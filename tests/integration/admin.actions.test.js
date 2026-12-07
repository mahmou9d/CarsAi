import { describe, it, expect, vi } from "vitest";
import { createUserFixture, createAdminFixture, createBookingFixture, createCarFixture } from "../fixtures/data";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const mockGetAuth = vi.fn();
vi.mock("@/lib/auth", () => ({
  getAuth: mockGetAuth,
}));

const mockBookingFindMany = vi.fn();
vi.mock("@/lib/prisma", () => ({
  db: {
    testDriveBooking: {
      findMany: mockBookingFindMany,
    },
  },
}));

const { getAdmin, getAdminTestDrives } = await import("@/actions/admin");

describe("Admin Server Actions (Integration)", () => {
  describe("getAdmin", () => {
    it("should return authorized=false when user is not logged in", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: null });

      const result = await getAdmin();

      expect(result).toEqual({ authorized: false, reason: "not-admin" });
    });

    it("should return authorized=false when user role is USER", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture({ role: "USER" }) });

      const result = await getAdmin();

      expect(result).toEqual({ authorized: false, reason: "not-admin" });
    });

    it("should return authorized=true when user role is ADMIN", async () => {
      const admin = createAdminFixture();
      mockGetAuth.mockResolvedValueOnce({ user: admin });

      const result = await getAdmin();

      expect(result).toEqual({ authorized: true, user: admin });
    });
  });

  describe("getAdminTestDrives", () => {
    it("should return error when called by non-admin user", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture({ role: "USER" }) });

      const result = await getAdminTestDrives({});

      expect(result).toEqual({
        success: false,
        error: "Unauthorized access",
      });
    });

    it("should return formatted bookings with search and status filters for admin", async () => {
      // Arrange
      mockGetAuth.mockResolvedValueOnce({ user: createAdminFixture() });
      mockBookingFindMany.mockResolvedValueOnce([
        {
          ...createBookingFixture(),
          car: createCarFixture(),
          user: { id: "user-1", name: "Test User", email: "user@example.com", imageUrl: null, phone: null },
        },
      ]);

      // Act
      const result = await getAdminTestDrives({ search: "Toyota", status: "PENDING" });

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].car.price).toBe(28500.5);
    });
  });
});

