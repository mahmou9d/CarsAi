"use server";

import { GoogleGenerativeAI } from "@google/generative-ai";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/lib/prisma";
import { getAuth } from "@/lib/auth";
import { serializeCarData } from "@/lib/helpers";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type { CarStatus, Prisma } from "@/lib/generated/prisma";

interface CarAICardetails {
  make: string;
  model: string;
  year: number;
  color: string;
  price: number;
  mileage: number;
  bodyType: string;
  fuelType: string;
  transmission: string;
  description: string;
  confidence: number;
}

interface AddCarInput {
  carData: {
    make: string;
    model: string;
    year: number;
    price: number | string;
    mileage: number;
    color: string;
    fuelType: string;
    transmission: string;
    bodyType: string;
    seats?: number | null;
    description: string;
    status?: CarStatus;
    featured?: boolean;
  };
  images: File[];
}

interface UpdateCarInput {
  id: string;
  carData: {
    make: string;
    model: string;
    year: string | number;
    price: string | number;
    mileage: string | number;
    color: string;
    fuelType: string;
    transmission: string;
    bodyType: string;
    seats?: string | number | null;
    description: string;
    status?: CarStatus;
    featured?: boolean;
  };
  existingImages?: string[];
  newImages?: File[];
}

interface GetAdminCarsQuery {
  search?: string;
  status?: string;
  sortBy?: string;
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  return buffer.toString("base64");
}

export async function processCarImageWithAI(file: File) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("Gemini API key is not configured");
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

    const base64Image = await fileToBase64(file);

    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: file.type,
      },
    };

    const prompt = `
          Analyze this car image and extract the following information:
          1. Make (manufacturer)
          2. Model
          3. Year (approximately)
          4. Color
          5. Body type (SUV, Sedan, Hatchback, etc.)
          6. Mileage
          7. Fuel type (your best guess)
          8. Transmission type (your best guess)
          9. Price (your best guess)
          10. Short Description as to be added to a car listing

          Format your response as a clean JSON object with these fields:
          {
            "make": "",
            "model": "",
            "year": 0000,
            "color": "",
            "price": 0,
            "mileage": 0,
            "bodyType": "",
            "fuelType": "",
            "transmission": "",
            "description": "",
            "confidence": 0.0
          }

          Important formatting rules:
          - "price" must contain numbers only. Do not include "$", commas, currency symbols, spaces, or any other characters.
            Example: 25000, NOT "$25,000".
          - "mileage" must contain numbers only. Do not include "km", "miles", commas, spaces, or any other characters.
            Example: 85000, NOT "85,000 km".
          - "year" must be a number.
          - "confidence" must be a number between 0 and 1.
          - If the price or mileage cannot be determined from the image, use 0.
          - Return valid JSON only. Do not include markdown, code fences, explanations, or any text outside the JSON object.

          For confidence, provide a value between 0 and 1 representing how confident you are in your overall identification.
        `;

    const result = await model.generateContent([imagePart, prompt]);
    const response = await result.response;
    const text = response.text();
    const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();

    try {
      const carDetails = JSON.parse(cleanedText) as CarAICardetails;

      const requiredFields: (keyof CarAICardetails)[] = [
        "make",
        "model",
        "year",
        "color",
        "bodyType",
        "price",
        "mileage",
        "fuelType",
        "transmission",
        "description",
        "confidence",
      ];

      const missingFields = requiredFields.filter(
        (field) => !(field in carDetails),
      );

      if (missingFields.length > 0) {
        throw new Error(
          `AI response missing required fields: ${missingFields.join(", ")}`,
        );
      }

      return {
        success: true,
        data: carDetails,
      };
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError);
      console.log("Raw response:", text);
      return {
        success: false,
        error: "Failed to parse AI response",
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("Gemini API error:" + message);
  }
}

export async function addCar({ carData, images }: AddCarInput) {
  try {
    const { user } = await getAuth();
    if (!user) throw new Error("Unauthorized");

    const carId = uuidv4();
    const folderPath = `cars/${carId}`;
    const imageUrls: string[] = [];

    for (let i = 0; i < images.length; i++) {
      const file = images[i];

      if (!file || typeof file.arrayBuffer !== "function") {
        console.warn("Skipping invalid image data");
        continue;
      }

      const arrayBuffer = await file.arrayBuffer();
      const imageBuffer = Buffer.from(arrayBuffer);
      const fileExtension = file.type?.split("/")[1] || "jpeg";
      const fileName = `image-${Date.now()}-${i}.${fileExtension}`;
      const filePath = `${folderPath}/${fileName}`;

      const { error } = await supabaseAdmin.storage
        .from("carai")
        .upload(filePath, imageBuffer, {
          contentType: file.type || `image/${fileExtension}`,
        });

      if (error) {
        console.error("Error uploading image:", error);
        throw new Error(`Failed to upload image: ${error.message}`);
      }

      const publicUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/carai/${filePath}`;
      imageUrls.push(publicUrl);
    }

    if (imageUrls.length === 0) {
      throw new Error("No valid images were uploaded");
    }

    await db.car.create({
      data: {
        id: carId,
        make: carData.make,
        model: carData.model,
        year: carData.year,
        price: carData.price,
        mileage: carData.mileage,
        color: carData.color,
        fuelType: carData.fuelType,
        transmission: carData.transmission,
        bodyType: carData.bodyType,
        seats: carData.seats,
        description: carData.description,
        status: carData.status ?? "AVAILABLE",
        featured: carData.featured ?? false,
        images: imageUrls,
      },
    });

    revalidatePath("/admin/cars");

    return {
      success: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("Error adding car:" + message);
  }
}

export async function getCars(query: string | GetAdminCarsQuery = "") {
  try {
    const search = typeof query === "string" ? query : query?.search || "";
    const status = typeof query === "object" ? query?.status : "";
    const sortBy =
      typeof query === "object" ? query?.sortBy || "newest" : "newest";

    const where: Prisma.CarWhereInput = {};

    if (status && status !== "ALL") {
      where.status = status as CarStatus;
    }

    if (search) {
      where.OR = [
        { make: { contains: search, mode: "insensitive" } },
        { model: { contains: search, mode: "insensitive" } },
        { color: { contains: search, mode: "insensitive" } },
      ];
    }

    let orderBy: Prisma.CarOrderByWithRelationInput = { createdAt: "desc" };
    if (sortBy === "oldest") orderBy = { createdAt: "asc" };
    else if (sortBy === "priceAsc") orderBy = { price: "asc" };
    else if (sortBy === "priceDesc") orderBy = { price: "desc" };
    else if (sortBy === "yearDesc") orderBy = { year: "desc" };
    else if (sortBy === "mileageAsc") orderBy = { mileage: "asc" };

    const cars = await db.car.findMany({
      where,
      orderBy,
    });

    const serializedCars = cars.map((car) => serializeCarData(car));

    return {
      success: true,
      data: serializedCars,
    };
  } catch (error) {
    console.error("Error fetching cars:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

export async function deleteCar(id: string) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") throw new Error("Unauthorized");

    const car = await db.car.findUnique({
      where: { id },
      select: { images: true },
    });

    if (!car) {
      return {
        success: false,
        error: "Car not found",
      };
    }

    await db.car.delete({
      where: { id },
    });

    try {
      const filePaths = car.images
        .map((imageUrl) => {
          const url = new URL(imageUrl);
          const pathMatch = url.pathname.match(/\/carai\/(.*)/);
          return pathMatch ? pathMatch[1] : null;
        })
        .filter((p): p is string => Boolean(p));

      if (filePaths.length > 0) {
        const { error } = await supabaseAdmin.storage
          .from("carai")
          .remove(filePaths);

        if (error) {
          console.error("Error deleting images:", error);
        }
      }
    } catch (storageError) {
      console.error("Error with storage operations:", storageError);
    }

    revalidatePath("/admin/cars");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Error deleting car:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

export async function updateCarStatus(
  id: string,
  { status, featured }: { status?: CarStatus; featured?: boolean },
) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") throw new Error("Unauthorized");

    const updateData: Prisma.CarUpdateInput = {};

    if (status !== undefined) {
      updateData.status = status;
    }

    if (featured !== undefined) {
      updateData.featured = featured;
    }

    await db.car.update({
      where: { id },
      data: updateData,
    });

    revalidatePath("/admin/cars");

    return {
      success: true,
    };
  } catch (error) {
    console.error("Error updating car status:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

export async function getCarByIdAdmin(id: string) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Admin privileges required");
    }

    const car = await db.car.findUnique({
      where: { id },
    });

    if (!car) {
      return {
        success: false,
        error: "Car not found",
      };
    }

    return {
      success: true,
      data: serializeCarData(car),
    };
  } catch (error) {
    console.error("Error fetching car for edit:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

export async function updateCar({
  id,
  carData,
  existingImages = [],
  newImages = [],
}: UpdateCarInput) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Admin privileges required");
    }

    const existingCar = await db.car.findUnique({
      where: { id },
    });

    if (!existingCar) {
      throw new Error("Car not found");
    }

    const keptImagesSet = new Set(existingImages);
    const imagesToDelete = existingCar.images.filter(
      (img) => !keptImagesSet.has(img),
    );

    if (imagesToDelete.length > 0) {
      try {
        const filePathsToDelete = imagesToDelete
          .map((imageUrl) => {
            try {
              const url = new URL(imageUrl);
              const pathMatch = url.pathname.match(/\/carai\/(.*)/);
              return pathMatch ? pathMatch[1] : null;
            } catch {
              return null;
            }
          })
          .filter((p): p is string => Boolean(p));

        if (filePathsToDelete.length > 0) {
          await supabaseAdmin.storage.from("carai").remove(filePathsToDelete);
        }
      } catch (storageError) {
        console.error(
          "Error removing deleted images from storage:",
          storageError,
        );
      }
    }

    const uploadedNewImageUrls: string[] = [];
    const folderPath = `cars/${id}`;

    if (newImages && newImages.length > 0) {
      for (let i = 0; i < newImages.length; i++) {
        const file = newImages[i];
        if (!file || typeof file.arrayBuffer !== "function") continue;

        const arrayBuffer = await file.arrayBuffer();
        const imageBuffer = Buffer.from(arrayBuffer);
        const fileExtension = file.type?.split("/")[1] || "jpeg";
        const fileName = `image-${Date.now()}-${i}.${fileExtension}`;
        const filePath = `${folderPath}/${fileName}`;

        const { error } = await supabaseAdmin.storage
          .from("carai")
          .upload(filePath, imageBuffer, {
            contentType: file.type || `image/${fileExtension}`,
          });

        if (error) {
          console.error("Error uploading new image:", error);
          throw new Error(`Failed to upload image: ${error.message}`);
        }

        const publicUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/carai/${filePath}`;
        uploadedNewImageUrls.push(publicUrl);
      }
    }

    const finalImages = [...existingImages, ...uploadedNewImageUrls];

    if (finalImages.length === 0) {
      throw new Error("A car must have at least one image");
    }

    const updatedCar = await db.car.update({
      where: { id },
      data: {
        make: carData.make,
        model: carData.model,
        year: parseInt(String(carData.year), 10),
        price: parseFloat(String(carData.price)),
        mileage: parseInt(String(carData.mileage), 10),
        color: carData.color,
        fuelType: carData.fuelType,
        transmission: carData.transmission,
        bodyType: carData.bodyType,
        seats: carData.seats ? parseInt(String(carData.seats), 10) : null,
        description: carData.description,
        status: carData.status ?? existingCar.status,
        featured: carData.featured ?? existingCar.featured,
        images: finalImages,
      },
    });

    revalidatePath("/admin/cars");
    revalidatePath(`/cars/${id}`);
    revalidatePath("/cars");
    revalidatePath("/");

    return {
      success: true,
      data: serializeCarData(updatedCar),
    };
  } catch (error) {
    console.error("Error updating car:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      error: message,
    };
  }
}

export async function submitCarInquiry({
  carId,
  name,
  email,
  phone,
  message,
  preferredContact = "EMAIL",
}: {
  carId?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  message: string;
  preferredContact?: string;
}) {
  try {
    if (!name || !email || !message) {
      throw new Error("Name, email, and message are required");
    }

    const { user: dbUser } = await getAuth();

    const inquiry = await db.carInquiry.create({
      data: {
        carId: carId || null,
        userId: dbUser?.id || null,
        name: name.trim(),
        email: email.trim(),
        phone: phone ? phone.trim() : null,
        message: message.trim(),
        preferredContact: preferredContact || "EMAIL",
        status: "NEW",
      },
    });

    return {
      success: true,
      message:
        "Thank you! Your inquiry has been submitted. Our team will contact you shortly.",
      data: inquiry,
    };
  } catch (error) {
    console.error("Error submitting inquiry:", error);
    const msg =
      error instanceof Error ? error.message : "Failed to submit inquiry";
    return {
      success: false,
      error: msg,
    };
  }
}

export async function updateCarPrice(id: string, newPrice: number | string) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Admin privileges required");
    }

    const priceNum = parseFloat(String(newPrice));
    if (isNaN(priceNum) || priceNum <= 0) {
      throw new Error("Please enter a valid positive price");
    }

    await db.car.update({
      where: { id },
      data: { price: priceNum },
    });

    revalidatePath("/admin/cars");
    revalidatePath(`/cars/${id}`);
    revalidatePath("/cars");
    revalidatePath("/");

    return { success: true };
  } catch (error) {
    console.error("Error updating car price:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: message };
  }
}

export async function bulkUpdateCarStatus(
  carIds: string[],
  newStatus: CarStatus,
) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Admin privileges required");
    }

    if (!Array.isArray(carIds) || carIds.length === 0) {
      throw new Error("No cars selected");
    }

    await db.car.updateMany({
      where: { id: { in: carIds } },
      data: { status: newStatus },
    });

    revalidatePath("/admin/cars");
    revalidatePath("/admin");
    revalidatePath("/cars");
    revalidatePath("/");

    return { success: true, count: carIds.length };
  } catch (error) {
    console.error("Error bulk updating cars:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: message };
  }
}

export async function bulkDeleteCars(carIds: string[]) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Admin privileges required");
    }

    if (!Array.isArray(carIds) || carIds.length === 0) {
      throw new Error("No cars selected");
    }

    await db.car.deleteMany({
      where: { id: { in: carIds } },
    });

    revalidatePath("/admin/cars");
    revalidatePath("/admin");
    revalidatePath("/cars");
    revalidatePath("/");

    return { success: true, count: carIds.length };
  } catch (error) {
    console.error("Error bulk deleting cars:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: message };
  }
}

export async function cloneCar(carId: string) {
  try {
    const { user } = await getAuth();
    if (!user || user.role !== "ADMIN") {
      throw new Error("Admin privileges required");
    }

    const source = await db.car.findUnique({
      where: { id: carId },
    });

    if (!source) throw new Error("Car not found");

    const cloned = await db.car.create({
      data: {
        make: source.make,
        model: `${source.model} (Copy)`,
        year: source.year,
        price: source.price,
        mileage: source.mileage,
        color: source.color,
        fuelType: source.fuelType,
        transmission: source.transmission,
        bodyType: source.bodyType,
        seats: source.seats,
        description: source.description,
        status: "AVAILABLE",
        featured: false,
        images: source.images || [],
      },
    });

    revalidatePath("/admin/cars");
    revalidatePath("/cars");
    revalidatePath("/");

    return { success: true, data: serializeCarData(cloned) };
  } catch (error) {
    console.error("Error cloning car:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return { success: false, error: message };
  }
}

