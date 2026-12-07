import { describe, it, expect, vi } from "vitest";
import { createUserFixture, createCarFixture } from "../fixtures/data";

// Mock dependencies used by API route handlers
const mockGetCurrentUser = vi.fn();
vi.mock("@/lib/auth", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

const mockExchangeCodeForSession = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { exchangeCodeForSession: mockExchangeCodeForSession },
  })),
}));

const mockCarFindMany = vi.fn();
vi.mock("@/lib/prisma", () => ({
  db: {
    car: { findMany: mockCarFindMany },
  },
}));

const { GET: getAuthMe } = await import("@/app/api/auth/me/route");
const { GET: getAuthCallback } = await import("@/app/api/auth/callback/route");
const { GET: getSimilarCars } = await import("@/app/api/similar-cars/route");

describe("API Route Handlers (Integration)", () => {
  describe("GET /api/auth/me", () => {
    it("should return { user: null } with 200 when unauthenticated", async () => {
      // Arrange
      mockGetCurrentUser.mockResolvedValueOnce(null);

      // Act
      const response = await getAuthMe();
      const body = await response.json();

      // Assert
      expect(response.status).toBe(200);
      expect(body).toEqual({ user: null });
    });

    it("should return public user profile fields when authenticated", async () => {
      // Arrange
      const user = createUserFixture();
      mockGetCurrentUser.mockResolvedValueOnce(user);

      // Act
      const response = await getAuthMe();
      const body = await response.json();

      // Assert
      expect(response.status).toBe(200);
      expect(body.user).toEqual({
        id: user.id,
        supabaseUserId: user.supabaseUserId,
        email: user.email,
        name: user.name,
        imageUrl: user.imageUrl,
        role: user.role,
        phone: user.phone,
      });
    });

    it("should return 500 when getCurrentUser throws an unexpected error", async () => {
      // Arrange
      mockGetCurrentUser.mockRejectedValueOnce(new Error("DB timeout"));

      // Act
      const response = await getAuthMe();
      const body = await response.json();

      // Assert
      expect(response.status).toBe(500);
      expect(body).toEqual({ user: null, error: "DB timeout" });
    });
  });

  describe("GET /api/auth/callback", () => {
    it("should redirect to next path when code exchange succeeds", async () => {
      // Arrange
      mockExchangeCodeForSession.mockResolvedValueOnce({ error: null });
      const request = new Request("http://localhost:3000/api/auth/callback?code=abc123&next=/cars");

      // Act
      const response = await getAuthCallback(request);

      // Assert
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost:3000/cars");
    });

    it("should redirect to /sign-in with error when code is missing or exchange fails", async () => {
      // Arrange
      const request = new Request("http://localhost:3000/api/auth/callback");

      // Act
      const response = await getAuthCallback(request);

      // Assert
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost:3000/sign-in?error=AuthCallbackError");
    });
  });

  describe("GET /api/similar-cars", () => {
    it("should query available cars matching bodyType or make and cap limit at 8", async () => {
      // Arrange
      const cars = [createCarFixture({ id: "car-2" })];
      mockCarFindMany.mockResolvedValueOnce(cars);
      const request = new Request(
        "http://localhost:3000/api/similar-cars?bodyType=Sedan&make=Toyota&excludeId=car-1&limit=20"
      );

      // Act
      const response = await getSimilarCars(request);
      const body = await response.json();

      // Assert
      expect(response.status).toBe(200);
      expect(mockCarFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 8, // Capped at 8
          where: {
            status: "AVAILABLE",
            id: { not: "car-1" },
            OR: [{ bodyType: "Sedan" }, { make: "Toyota" }],
          },
        })
      );
      expect(body.cars).toHaveLength(1);
    });

    it("should return empty cars array with 200 when database query fails", async () => {
      // Arrange
      mockCarFindMany.mockRejectedValueOnce(new Error("Query error"));
      const request = new Request("http://localhost:3000/api/similar-cars");

      // Act
      const response = await getSimilarCars(request);
      const body = await response.json();

      // Assert
      expect(response.status).toBe(200);
      expect(body).toEqual({ cars: [] });
    });
  });
});

