/**
 * Reusable test fixtures and factories (no real database data).
 */

export const createUserFixture = (overrides = {}) => ({
  id: "user-1",
  supabaseUserId: "supa-user-1",
  clerkUserId: null,
  email: "user@example.com",
  name: "Test User",
  imageUrl: "https://example.com/avatar.png",
  phone: "+1234567890",
  role: "USER",
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-01T10:00:00.000Z"),
  ...overrides,
});

export const createAdminFixture = (overrides = {}) =>
  createUserFixture({
    id: "admin-1",
    supabaseUserId: "supa-admin-1",
    email: "admin@example.com",
    name: "Admin User",
    role: "ADMIN",
    ...overrides,
  });

export const createCarFixture = (overrides = {}) => ({
  id: "car-1",
  make: "Toyota",
  model: "Camry",
  year: 2024,
  price: { toString: () => "28500.50" }, // Mimics Prisma Decimal
  mileage: 12000,
  color: "Silver",
  fuelType: "Hybrid",
  transmission: "Automatic",
  bodyType: "Sedan",
  seats: 5,
  description: "Reliable mid-size hybrid sedan",
  status: "AVAILABLE",
  featured: true,
  images: ["https://example.com/car1.jpg"],
  createdAt: new Date("2026-02-01T12:00:00.000Z"),
  updatedAt: new Date("2026-02-02T12:00:00.000Z"),
  ...overrides,
});

export const createBookingFixture = (overrides = {}) => ({
  id: "booking-1",
  carId: "car-1",
  userId: "user-1",
  bookingDate: new Date("2026-03-15T00:00:00.000Z"),
  startTime: "10:00",
  endTime: "11:00",
  status: "PENDING",
  notes: "Prefer morning slot",
  createdAt: new Date("2026-03-01T09:00:00.000Z"),
  updatedAt: new Date("2026-03-01T09:00:00.000Z"),
  ...overrides,
});

