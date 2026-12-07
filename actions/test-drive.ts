"use server";

import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { serializeCarData } from "@/lib/helpers";
import type { ActionResponse, BookingStatus, SerializedCar, TestDriveBooking } from "@/types";

interface BookTestDriveInput {
  carId: string;
  bookingDate: string | Date;
  startTime: string;
  endTime: string;
  notes?: string | null;
}

export interface FormattedTestDriveBooking {
  id: string;
  carId: string;
  car: SerializedCar;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Books a test drive for a car
 */
export async function bookTestDrive({
  carId,
  bookingDate,
  startTime,
  endTime,
  notes,
}: BookTestDriveInput): Promise<ActionResponse<TestDriveBooking>> {
  try {
    // Authenticate user
    const { user } = await getAuth();
    if (!user) throw new Error("You must be logged in to book a test drive");

    // Check if car exists and is available
    const car = await db.car.findUnique({
      where: { id: carId, status: "AVAILABLE" },
    });

    if (!car) throw new Error("Car not available for test drive");

    // Check if slot is already booked
    const existingBooking = await db.testDriveBooking.findFirst({
      where: {
        carId,
        bookingDate: new Date(bookingDate),
        startTime,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    });

    if (existingBooking) {
      throw new Error(
        "This time slot is already booked. Please select another time.",
      );
    }

    // Create the booking
    const booking = await db.testDriveBooking.create({
      data: {
        carId,
        userId: user.id,
        bookingDate: new Date(bookingDate),
        startTime,
        endTime,
        notes: notes || null,
        status: "PENDING",
      },
    });

    // Revalidate relevant paths
    revalidatePath(`/test-drive/${carId}`);
    revalidatePath(`/cars/${carId}`);

    return {
      success: true,
      data: booking,
    };
  } catch (error) {
    console.error("Error booking test drive:", error);
    const message =
      error instanceof Error ? error.message : "Failed to book test drive";
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Get user's test drive bookings - reservations page
 */
export async function getUserTestDrives(): Promise<
  ActionResponse<FormattedTestDriveBooking[]>
> {
  try {
    const { user } = await getAuth();
    if (!user) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    // Get user's test drive bookings
    const bookings = await db.testDriveBooking.findMany({
      where: { userId: user.id },
      include: {
        car: true,
      },
      orderBy: { bookingDate: "desc" },
    });

    // Format the bookings
    const formattedBookings: FormattedTestDriveBooking[] = bookings.map(
      (booking) => ({
        id: booking.id,
        carId: booking.carId,
        car: serializeCarData(booking.car),
        bookingDate: booking.bookingDate.toISOString(),
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: booking.status,
        notes: booking.notes,
        createdAt: booking.createdAt.toISOString(),
        updatedAt: booking.updatedAt.toISOString(),
      }),
    );

    return {
      success: true,
      data: formattedBookings,
    };
  } catch (error) {
    console.error("Error fetching test drives:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Cancel a test drive booking
 */
export async function cancelTestDrive(
  bookingId: string,
): Promise<ActionResponse<void>> {
  try {
    const { user } = await getAuth();
    if (!user) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    // Get the booking
    const booking = await db.testDriveBooking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      return {
        success: false,
        error: "Booking not found",
      };
    }

    // Check if user owns this booking or is an admin
    if (booking.userId !== user.id && user.role !== "ADMIN") {
      return {
        success: false,
        error: "Unauthorized to cancel this booking",
      };
    }

    // Check if booking can be cancelled
    if (booking.status === "CANCELLED") {
      return {
        success: false,
        error: "Booking is already cancelled",
      };
    }

    if (booking.status === "COMPLETED") {
      return {
        success: false,
        error: "Cannot cancel a completed booking",
      };
    }

    // Update the booking status
    await db.testDriveBooking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    });

    // Revalidate paths
    revalidatePath("/reservations");
    revalidatePath("/admin/test-drives");

    return {
      success: true,
      message: "Test drive cancelled successfully",
    };
  } catch (error) {
    console.error("Error cancelling test drive:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

