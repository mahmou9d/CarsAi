import { describe, it, expect, vi } from "vitest";
import {
  createUserFixture,
  createAdminFixture,
  createCarFixture,
  createBookingFixture,
} from "../fixtures/data";

// Mock Next.js cache revalidation
const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

// Mock auth & Prisma DB (isolated from real database)
const mockGetAuth = vi.fn();
vi.mock("@/lib/auth", () => ({
  getAuth: mockGetAuth,
}));

const mockCarFindUnique = vi.fn();
const mockBookingFindFirst = vi.fn();
const mockBookingFindUnique = vi.fn();
const mockBookingFindMany = vi.fn();
const mockBookingCreate = vi.fn();
const mockBookingUpdate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  db: {
    car: { findUnique: mockCarFindUnique },
    testDriveBooking: {
      findFirst: mockBookingFindFirst,
      findUnique: mockBookingFindUnique,
      findMany: mockBookingFindMany,
      create: mockBookingCreate,
      update: mockBookingUpdate,
    },
  },
}));

const { bookTestDrive, getUserTestDrives, cancelTestDrive } = await import(
  "@/actions/test-drive"
);

describe("Test Drive Server Actions (Integration)", () => {
  describe("bookTestDrive", () => {
    const validPayload = {
      carId: "car-1",
      bookingDate: "2026-04-10",
      startTime: "10:00",
      endTime: "11:00",
      notes: "Looking forward to it",
    };

    it("should reject unauthenticated users", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: null });

      // Act
      const result = await bookTestDrive(validPayload);

      // Assert
      expect(result).toEqual({
        success: false,
        error: "You must be logged in to book a test drive",
      });
    });

    it("should fail when car is not found or not available", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockCarFindUnique.mockResolvedValueOnce(null);

      // Act
      const result = await bookTestDrive(validPayload);

      // Assert
      expect(result).toEqual({
        success: false,
        error: "Car not available for test drive",
      });
    });

    it("should fail when the requested time slot is already booked", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockCarFindUnique.mockResolvedValueOnce(createCarFixture());
      mockBookingFindFirst.mockResolvedValueOnce(createBookingFixture());

      // Act
      const result = await bookTestDrive(validPayload);

      // Assert
      expect(result).toEqual({
        success: false,
        error: "This time slot is already booked. Please select another time.",
      });
    });

    it("should create a PENDING booking and revalidate paths on success", async () => {
      // Arrange
      const user = createUserFixture();
      const createdBooking = createBookingFixture();
      mockGetAuth.mockResolvedValueOnce({ user });
      mockCarFindUnique.mockResolvedValueOnce(createCarFixture());
      mockBookingFindFirst.mockResolvedValueOnce(null);
      mockBookingCreate.mockResolvedValueOnce(createdBooking);

      // Act
      const result = await bookTestDrive(validPayload);

      // Assert
      expect(result).toEqual({ success: true, data: createdBooking });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/test-drive/car-1");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/cars/car-1");
    });
  });

  describe("getUserTestDrives", () => {
    it("should return Unauthorized when user is not logged in", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: null });

      // Act
      const result = await getUserTestDrives();

      // Assert
      expect(result).toEqual({ success: false, error: "Unauthorized" });
    });

    it("should return serialized test drive bookings for authenticated user", async () => {
      // Arrange
      const user = createUserFixture();
      const bookingWithCar = {
        ...createBookingFixture(),
        car: createCarFixture(),
      };
      mockGetAuth.mockResolvedValueOnce({ user });
      mockBookingFindMany.mockResolvedValueOnce([bookingWithCar]);

      // Act
      const result = await getUserTestDrives();

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].car.price).toBe(28500.5);
      expect(result.data[0].bookingDate).toBe("2026-03-15T00:00:00.000Z");
    });
  });

  describe("cancelTestDrive (Auth & Permissions)", () => {
    it("should return Unauthorized when user is not logged in", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: null });

      const result = await cancelTestDrive("booking-1");

      expect(result).toEqual({ success: false, error: "Unauthorized" });
    });

    it("should return error when booking does not exist", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockBookingFindUnique.mockResolvedValueOnce(null);

      const result = await cancelTestDrive("non-existent");

      expect(result).toEqual({ success: false, error: "Booking not found" });
    });

    it("should deny a regular user from cancelling another user's booking", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture({ id: "user-2" }) });
      mockBookingFindUnique.mockResolvedValueOnce(createBookingFixture({ userId: "user-1" }));

      // Act
      const result = await cancelTestDrive("booking-1");

      // Assert
      expect(result).toEqual({
        success: false,
        error: "Unauthorized to cancel this booking",
      });
    });

    it("should allow the booking owner (regular user) to cancel their own booking", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture({ id: "user-1", role: "USER" }) });
      mockBookingFindUnique.mockResolvedValueOnce(createBookingFixture({ userId: "user-1", status: "PENDING" }));
      mockBookingUpdate.mockResolvedValueOnce({});

      // Act
      const result = await cancelTestDrive("booking-1");

      // Assert
      expect(result).toEqual({
        success: true,
        message: "Test drive cancelled successfully",
      });
      expect(mockBookingUpdate).toHaveBeenCalledWith({
        where: { id: "booking-1" },
        data: { status: "CANCELLED" },
      });
    });

    it("should allow an ADMIN to cancel any user's booking", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: createAdminFixture({ id: "admin-1" }) });
      mockBookingFindUnique.mockResolvedValueOnce(createBookingFixture({ userId: "user-1", status: "CONFIRMED" }));
      mockBookingUpdate.mockResolvedValueOnce({});

      // Act
      const result = await cancelTestDrive("booking-1");

      // Assert
      expect(result).toEqual({
        success: true,
        message: "Test drive cancelled successfully",
      });
    });

    it("should reject cancelling an already cancelled or completed booking", async () => {
      // Arrange: already cancelled
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture({ id: "user-1" }) });
      mockBookingFindUnique.mockResolvedValueOnce(createBookingFixture({ status: "CANCELLED" }));

      const res1 = await cancelTestDrive("booking-1");
      expect(res1).toEqual({ success: false, error: "Booking is already cancelled" });

      // Arrange: already completed
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture({ id: "user-1" }) });
      mockBookingFindUnique.mockResolvedValueOnce(createBookingFixture({ status: "COMPLETED" }));

      const res2 = await cancelTestDrive("booking-1");
      expect(res2).toEqual({ success: false, error: "Cannot cancel a completed booking" });
    });
  });
});

