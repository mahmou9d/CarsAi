import { describe, it, expect, vi } from "vitest";
import { createUserFixture } from "../fixtures/data";

// Mock external dependencies (Supabase server client & Prisma DB)
const mockGetUser = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
  })),
}));

const mockUserFindFirst = vi.fn();
const mockUserUpdate = vi.fn();
const mockUserCreate = vi.fn();
vi.mock("@/lib/prisma", () => ({
  db: {
    user: {
      findFirst: mockUserFindFirst,
      update: mockUserUpdate,
      create: mockUserCreate,
    },
  },
}));

const { getCurrentUser, getAuth } = await import("@/lib/auth");

describe("lib/auth", () => {
  describe("getCurrentUser", () => {
    it("should return null when Supabase returns no user or an auth error", async () => {
      // Arrange
      mockGetUser.mockResolvedValueOnce({
        data: { user: null },
        error: { message: "Invalid token" },
      });

      // Act
      const result = await getCurrentUser();

      // Assert
      expect(result).toBeNull();
      expect(mockUserFindFirst).not.toHaveBeenCalled();
    });

    it("should return existing database user when supabaseUserId already matches", async () => {
      // Arrange
      const dbUser = createUserFixture();
      mockGetUser.mockResolvedValueOnce({
        data: { user: { id: dbUser.supabaseUserId, email: dbUser.email } },
        error: null,
      });
      mockUserFindFirst.mockResolvedValueOnce(dbUser);

      // Act
      const result = await getCurrentUser();

      // Assert
      expect(result).toEqual(dbUser);
      expect(mockUserUpdate).not.toHaveBeenCalled();
      expect(mockUserCreate).not.toHaveBeenCalled();
    });

    it("should link supabaseUserId when user is found by email without supabaseUserId", async () => {
      // Arrange
      const legacyUser = createUserFixture({ supabaseUserId: null });
      const linkedUser = createUserFixture({ supabaseUserId: "supa-new-1" });
      mockGetUser.mockResolvedValueOnce({
        data: { user: { id: "supa-new-1", email: legacyUser.email } },
        error: null,
      });
      mockUserFindFirst.mockResolvedValueOnce(legacyUser);
      mockUserUpdate.mockResolvedValueOnce(linkedUser);

      // Act
      const result = await getCurrentUser();

      // Assert
      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: legacyUser.id },
        data: { supabaseUserId: "supa-new-1" },
      });
      expect(result).toEqual(linkedUser);
    });

    it("should create a new user with metadata fallbacks when user does not exist in DB", async () => {
      // Arrange
      const createdUser = createUserFixture({
        supabaseUserId: "supa-99",
        email: "newuser@example.com",
        name: "newuser",
        imageUrl: null,
      });
      mockGetUser.mockResolvedValueOnce({
        data: {
          user: {
            id: "supa-99",
            email: "newuser@example.com",
            user_metadata: {},
          },
        },
        error: null,
      });
      mockUserFindFirst.mockResolvedValueOnce(null);
      mockUserCreate.mockResolvedValueOnce(createdUser);

      // Act
      const result = await getCurrentUser();

      // Assert
      expect(mockUserCreate).toHaveBeenCalledWith({
        data: {
          supabaseUserId: "supa-99",
          email: "newuser@example.com",
          name: "newuser",
          imageUrl: null,
        },
      });
      expect(result).toEqual(createdUser);
    });

    it("should return null when an unexpected database error occurs", async () => {
      // Arrange
      mockGetUser.mockRejectedValueOnce(new Error("Connection failed"));

      // Act
      const result = await getCurrentUser();

      // Assert
      expect(result).toBeNull();
    });
  });

  describe("getAuth", () => {
    it("should return null IDs when user is not authenticated", async () => {
      // Arrange
      mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      // Act
      const result = await getAuth();

      // Assert
      expect(result).toEqual({ userId: null, dbUserId: null, user: null });
    });

    it("should return userId, dbUserId, and user when authenticated", async () => {
      // Arrange
      const dbUser = createUserFixture();
      mockGetUser.mockResolvedValueOnce({
        data: { user: { id: dbUser.supabaseUserId, email: dbUser.email } },
        error: null,
      });
      mockUserFindFirst.mockResolvedValueOnce(dbUser);

      // Act
      const result = await getAuth();

      // Assert
      expect(result).toEqual({
        userId: dbUser.supabaseUserId,
        dbUserId: dbUser.id,
        user: dbUser,
      });
    });
  });
});

