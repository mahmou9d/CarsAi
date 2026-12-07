import type {
  User,
  Car,
  TestDriveBooking,
  DealershipInfo,
  WorkingHour,
  CarStatus,
  UserRole,
  BookingStatus,
} from "@/lib/generated/prisma";

export type {
  User,
  Car,
  TestDriveBooking,
  DealershipInfo,
  WorkingHour,
  CarStatus,
  UserRole,
  BookingStatus,
};

/**
 * Car shape after serializeCarData() converts Decimal & Date fields for Client Components
 */
export interface SerializedCar extends Omit<Car, "price" | "createdAt" | "updatedAt"> {
  price: number;
  createdAt?: string;
  updatedAt?: string;
  wishlisted: boolean;
}

/**
 * Minimal car snapshot stored in localStorage (compare & recently viewed)
 */
export interface MinimalCar {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  color: string;
  fuelType: string;
  transmission: string;
  bodyType: string;
  seats?: number | null;
  images: string[];
  description?: string;
  status?: CarStatus | string;
  viewedAt?: number;
}

/**
 * Standard Server Action response wrapper
 */
export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AuthResult {
  userId: string | null;
  dbUserId: string | null;
  user: User | null;
}

