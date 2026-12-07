import type { SerializedCar } from "@/types";

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
};

interface SerializableCarInput {
  price?: { toString(): string } | number | string | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
  [key: string]: unknown;
}

/**
 * Helper function to serialize car data for Client Components
 */
export const serializeCarData = <T extends SerializableCarInput>(
  car: T,
  wishlisted = false,
): Omit<T, "price" | "createdAt" | "updatedAt"> & {
  price: number;
  createdAt: string | undefined;
  updatedAt: string | undefined;
  wishlisted: boolean;
} & Partial<SerializedCar> => {
  return {
    ...car,
    price: car.price ? parseFloat(car.price.toString()) : 0,
    createdAt: car.createdAt?.toISOString(),
    updatedAt: car.updatedAt?.toISOString(),
    wishlisted,
  };
};

