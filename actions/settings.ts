"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/prisma";
import { getAuth } from "@/lib/auth";
import type { DayOfWeek, UserRole } from "@/lib/generated/prisma";

interface WorkingHourInput {
  dayOfWeek: DayOfWeek;
  openTime: string;
  closeTime: string;
  isOpen: boolean;
}

interface UpdateDealershipProfileInput {
  name?: string;
  address?: string;
  phone?: string;
  email?: string;
}

export async function getDealershipInfo() {
  try {
    const { user } = await getAuth();
    if (!user) throw new Error("Unauthorized");

    let dealership = await db.dealershipInfo.findFirst({
      include: {
        workingHours: {
          orderBy: {
            dayOfWeek: "asc",
          },
        },
      },
    });

    if (!dealership) {
      dealership = await db.dealershipInfo.create({
        data: {
          workingHours: {
            create: [
              { dayOfWeek: "MONDAY", openTime: "09:00", closeTime: "18:00", isOpen: true },
              { dayOfWeek: "TUESDAY", openTime: "09:00", closeTime: "18:00", isOpen: true },
              { dayOfWeek: "WEDNESDAY", openTime: "09:00", closeTime: "18:00", isOpen: true },
              { dayOfWeek: "THURSDAY", openTime: "09:00", closeTime: "18:00", isOpen: true },
              { dayOfWeek: "FRIDAY", openTime: "09:00", closeTime: "18:00", isOpen: true },
              { dayOfWeek: "SATURDAY", openTime: "10:00", closeTime: "16:00", isOpen: true },
              { dayOfWeek: "SUNDAY", openTime: "10:00", closeTime: "16:00", isOpen: false },
            ],
          },
        },
        include: {
          workingHours: {
            orderBy: {
              dayOfWeek: "asc",
            },
          },
        },
      });
    }

    return {
      success: true,
      data: {
        ...dealership,
        createdAt: dealership.createdAt.toISOString(),
        updatedAt: dealership.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("Error fetching dealership info:" + message);
  }
}

export async function saveWorkingHours(workingHours: WorkingHourInput[]) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Unauthorized: Admin access required");
    }

    const dealership = await db.dealershipInfo.findFirst();

    if (!dealership) {
      throw new Error("Dealership info not found");
    }

    await db.workingHour.deleteMany({
      where: { dealershipId: dealership.id },
    });

    for (const hour of workingHours) {
      await db.workingHour.create({
        data: {
          dayOfWeek: hour.dayOfWeek,
          openTime: hour.openTime,
          closeTime: hour.closeTime,
          isOpen: hour.isOpen,
          dealershipId: dealership.id,
        },
      });
    }

    revalidatePath("/admin/settings");
    revalidatePath("/");

    return {
      success: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("Error saving working hours:" + message);
  }
}

export async function getUsers() {
  try {
    const { user: adminUser } = await getAuth();
    if (!adminUser || adminUser.role !== "ADMIN") {
      throw new Error("Unauthorized: Admin access required");
    }

    const users = await db.user.findMany({
      orderBy: { createdAt: "desc" },
    });

    return {
      success: true,
      data: users.map((user) => ({
        ...user,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      })),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("Error fetching users:" + message);
  }
}

export async function updateUserRole(userId: string, role: UserRole) {
  try {
    const { user: adminUser } = await getAuth();
    if (!adminUser || adminUser.role !== "ADMIN") {
      throw new Error("Unauthorized: Admin access required");
    }

    await db.user.update({
      where: { id: userId },
      data: { role },
    });

    revalidatePath("/admin/settings");

    return {
      success: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("Error updating user role:" + message);
  }
}

export async function updateDealershipProfile({
  name,
  address,
  phone,
  email,
}: UpdateDealershipProfileInput) {
  try {
    const { user: adminUser } = await getAuth();
    if (!adminUser || adminUser.role !== "ADMIN") {
      throw new Error("Unauthorized: Admin access required");
    }

    let dealership = await db.dealershipInfo.findFirst();

    if (!dealership) {
      dealership = await db.dealershipInfo.create({
        data: {
          name: name || "CarsAi",
          address: address || "Egypt Cairo",
          phone: phone || "01009014597",
          email: email || "support@carsai.com",
        },
      });
    } else {
      dealership = await db.dealershipInfo.update({
        where: { id: dealership.id },
        data: {
          name: name?.trim() || dealership.name,
          address: address?.trim() || dealership.address,
          phone: phone?.trim() || dealership.phone,
          email: email?.trim() || dealership.email,
        },
      });
    }

    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    revalidatePath("/");

    return {
      success: true,
      data: {
        ...dealership,
        createdAt: dealership.createdAt.toISOString(),
        updatedAt: dealership.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("Error updating dealership profile:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

