import { describe, it, expect } from "vitest";
import { cn } from "@/lib/utils";

describe("lib/utils - cn", () => {
  it("should merge multiple class names and resolve Tailwind conflicts", () => {
    // Arrange & Act
    const result = cn("px-2 py-1", "px-4", "text-sm");

    // Assert
    expect(result).toBe("py-1 px-4 text-sm");
  });

  it("should ignore falsy values and support conditional class objects", () => {
    // Arrange
    const isActive = true;
    const isDisabled = false;

    // Act
    const result = cn("base-btn", isActive && "bg-blue-500", isDisabled && "opacity-50", null, undefined);

    // Assert
    expect(result).toBe("base-btn bg-blue-500");
  });
});

