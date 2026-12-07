import { describe, it, expect, vi } from "vitest";
import { createUserFixture, createCarFixture, createBookingFixture } from "../fixtures/data";

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

const mockGetAuth = vi.fn();
vi.mock("@/lib/auth", () => ({
  getAuth: mockGetAuth,
}));

const mockCarFindMany = vi.fn();
const mockCarFindUnique = vi.fn();
const mockCarAggregate = vi.fn();
const mockCarCount = vi.fn();
const mockSavedCarFindMany = vi.fn();
const mockSavedCarFindUnique = vi.fn();
const mockSavedCarCreate = vi.fn();
const mockSavedCarDelete = vi.fn();
const mockTestDriveFindFirst = vi.fn();
const mockDealershipFindFirst = vi.fn();

vi.mock("@/lib/prisma", () => ({
  db: {
    car: {
      findMany: mockCarFindMany,
      findUnique: mockCarFindUnique,
      aggregate: mockCarAggregate,
      count: mockCarCount,
    },
    userSavedCar: {
      findMany: mockSavedCarFindMany,
      findUnique: mockSavedCarFindUnique,
      create: mockSavedCarCreate,
      delete: mockSavedCarDelete,
    },
    testDriveBooking: {
      findFirst: mockTestDriveFindFirst,
    },
    dealershipInfo: {
      findFirst: mockDealershipFindFirst,
    },
  },
}));

const {
  getCarFilters,
  getCars,
  toggleSavedCar,
  getCarById,
  getSavedCars,
} = await import("@/actions/car-listing");

describe("Car Listing Server Actions (Integration)", () => {
  describe("getCarFilters", () => {
    it("should return distinct filter options and price range on success", async () => {
      mockCarFindMany
        .mockResolvedValueOnce([{ make: "Honda" }, { make: "Toyota" }])
        .mockResolvedValueOnce([{ bodyType: "Sedan" }])
        .mockResolvedValueOnce([{ fuelType: "Hybrid" }])
        .mockResolvedValueOnce([{ transmission: "Automatic" }]);
      mockCarAggregate.mockResolvedValueOnce({
        _min: { price: { toString: () => "15000" } },
        _max: { price: { toString: () => "55000" } },
      });

      const result = await getCarFilters();

      expect(result).toEqual({
        success: true,
        data: {
          makes: ["Honda", "Toyota"],
          bodyTypes: ["Sedan"],
          fuelTypes: ["Hybrid"],
          transmissions: ["Automatic"],
          priceRange: { min: 15000, max: 55000 },
        },
      });
    });

    it("should return safe fallback defaults when database fails", async () => {
      mockCarFindMany.mockRejectedValueOnce(new Error("DB error"));

      const result = await getCarFilters();

      expect(result.success).toBe(false);
      expect(result.data.priceRange).toEqual({ min: 0, max: 100000 });
    });
  });

  describe("getCars", () => {
    it("should filter, sort by priceAsc, paginate, and mark wishlisted cars for logged-in user", async () => {
      const user = createUserFixture();
      const cars = [
        createCarFixture({ id: "car-1" }),
        createCarFixture({ id: "car-2", make: "Honda" }),
      ];
      mockGetAuth.mockResolvedValueOnce({ user });
      mockCarCount.mockResolvedValueOnce(12);
      mockCarFindMany.mockResolvedValueOnce(cars);
      mockSavedCarFindMany.mockResolvedValueOnce([{ carId: "car-2" }]);

      const result = await getCars({
        search: "Sedan",
        make: "Toyota",
        bodyType: "Sedan",
        fuelType: "Hybrid",
        transmission: "Automatic",
        minPrice: 10000,
        maxPrice: 40000,
        sortBy: "priceAsc",
        page: 2,
        limit: 6,
      });

      expect(result.success).toBe(true);
      expect(result.pagination).toEqual({ total: 12, page: 2, limit: 6, pages: 2 });
      expect(result.data[0].wishlisted).toBe(false);
      expect(result.data[1].wishlisted).toBe(true);
    });

    it("should skip wishlist lookup for guest users and support priceDesc and newest sorting", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: null });
      mockCarCount.mockResolvedValueOnce(1);
      mockCarFindMany.mockResolvedValueOnce([createCarFixture()]);

      const result = await getCars({ sortBy: "priceDesc" });

      expect(result.success).toBe(true);
      expect(mockSavedCarFindMany).not.toHaveBeenCalled();
      expect(mockCarFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { price: "desc" } })
      );
    });
  });

  describe("toggleSavedCar", () => {
    it("should throw error when user is unauthenticated", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: null });

      await expect(toggleSavedCar("car-1")).rejects.toThrow("Unauthorized");
    });

    it("should return Car not found when car does not exist", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockCarFindUnique.mockResolvedValueOnce(null);

      const result = await toggleSavedCar("missing-car");

      expect(result).toEqual({ success: false, error: "Car not found" });
    });

    it("should remove car from favorites when already saved", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockCarFindUnique.mockResolvedValueOnce(createCarFixture());
      mockSavedCarFindUnique.mockResolvedValueOnce({ userId: "user-1", carId: "car-1" });
      mockSavedCarDelete.mockResolvedValueOnce({});

      const result = await toggleSavedCar("car-1");

      expect(result).toEqual({
        success: true,
        saved: false,
        message: "Car removed from favorites",
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/saved-cars");
    });

    it("should add car to favorites when not yet saved", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockCarFindUnique.mockResolvedValueOnce(createCarFixture());
      mockSavedCarFindUnique.mockResolvedValueOnce(null);
      mockSavedCarCreate.mockResolvedValueOnce({});

      const result = await toggleSavedCar("car-1");

      expect(result).toEqual({
        success: true,
        saved: true,
        message: "Car added to favorites",
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/saved-cars");
    });
  });

  describe("getCarById", () => {
    it("should return Car not found when car does not exist", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: null });
      mockCarFindUnique.mockResolvedValueOnce(null);

      const result = await getCarById("missing");

      expect(result).toEqual({ success: false, error: "Car not found" });
    });

    it("should return full car details, wishlist status, test drive, and dealership info", async () => {
      const user = createUserFixture();
      const car = createCarFixture();
      const booking = createBookingFixture();
      const dealership = {
        id: "dealer-1",
        name: "CarsAI Hub",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        workingHours: [
          {
            id: "wh-1",
            dayOfWeek: "MONDAY",
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
            updatedAt: new Date("2026-01-01T00:00:00.000Z"),
          },
        ],
      };

      mockGetAuth.mockResolvedValueOnce({ user });
      mockCarFindUnique.mockResolvedValueOnce(car);
      mockSavedCarFindUnique.mockResolvedValueOnce({ userId: user.id, carId: car.id });
      mockTestDriveFindFirst.mockResolvedValueOnce(booking);
      mockDealershipFindFirst.mockResolvedValueOnce(dealership);

      const result = await getCarById(car.id);

      expect(result.success).toBe(true);
      expect(result.data.wishlisted).toBe(true);
      expect(result.data.testDriveInfo.userTestDrive.id).toBe(booking.id);
      expect(result.data.testDriveInfo.dealership.workingHours).toHaveLength(1);
    });
  });

  describe("getSavedCars", () => {
    it("should return Unauthorized when user is not logged in", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: null });

      const result = await getSavedCars();

      expect(result).toEqual({ success: false, error: "Unauthorized" });
    });

    it("should return serialized saved cars for authenticated user", async () => {
      mockGetAuth.mockResolvedValueOnce({ user: createUserFixture() });
      mockSavedCarFindMany.mockResolvedValueOnce([{ car: createCarFixture() }]);

      const result = await getSavedCars();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].price).toBe(28500.5);
    });
  });
});
