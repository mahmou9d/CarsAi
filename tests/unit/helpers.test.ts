import { describe, it, expect } from "vitest";
import { formatCurrency, serializeCarData } from "@/lib/helpers";
import { createCarFixture } from "../fixtures/data";

describe("lib/helpers", () => {
  describe("formatCurrency", () => {
    it("should format a positive integer amount as USD currency", () => {
      // Arrange
      const amount = 25000;

      // Act
      const result = formatCurrency(amount);

      // Assert
      expect(result).toBe("$25,000.00");
    });

    it("should format zero and decimal amounts accurately", () => {
      expect(formatCurrency(0)).toBe("$0.00");
      expect(formatCurrency(19999.95)).toBe("$19,999.95");
    });

    it("should format negative amounts with a leading minus sign", () => {
      expect(formatCurrency(-500)).toBe("-$500.00");
    });
  });

  describe("serializeCarData", () => {
    it("should serialize Prisma Decimal price and Date fields with default wishlisted=false", () => {
      // Arrange
      const car = createCarFixture();

      // Act
      const result = serializeCarData(car);

      // Assert
      expect(result.price).toBe(28500.5);
      expect(result.createdAt).toBe("2026-02-01T12:00:00.000Z");
      expect(result.updatedAt).toBe("2026-02-02T12:00:00.000Z");
      expect(result.wishlisted).toBe(false);
      expect(result.make).toBe("Toyota");
    });

    it("should preserve wishlisted=true when passed explicitly", () => {
      // Arrange
      const car = createCarFixture();

      // Act
      const result = serializeCarData(car, true);

      // Assert
      expect(result.wishlisted).toBe(true);
    });

    it("should handle missing price and optional date fields gracefully", () => {
      // Arrange
      const car = createCarFixture({
        price: null,
        createdAt: undefined,
        updatedAt: undefined,
      });

      // Act
      const result = serializeCarData(car);

      // Assert
      expect(result.price).toBe(0);
      expect(result.createdAt).toBeUndefined();
      expect(result.updatedAt).toBeUndefined();
    });
  });
});

