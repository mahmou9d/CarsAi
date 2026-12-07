# 🚗 CarsAI — AI-Powered Car Marketplace & Dealership Platform

**CarsAI** is a full-stack web platform for buying, selling, comparing, financing, and servicing cars, powered by **Google Gemini AI**.

### What Does the Website Do?
CarsAI connects **car buyers/owners** with a **dealership management portal**:

- **For Customers:**
  - **Browse & Smart Search (`/`, `/cars`):** Search cars by keyword, filter by make, body type, fuel type, transmission, and price range, or **upload a car photo** so Gemini AI identifies the make, body type, and color and finds matching cars.
  - **Car Details & Tools (`/cars/[id]`, `/compare`, `/finance`):** View full specifications, image gallery, reviews, similar cars, calculate monthly installments (EMI), and compare multiple cars side by side.
  - **AI Car Assistant:** Interactive AI assistant to help users choose vehicles and answer questions.
  - **Book Test Drives (`/test-drive/[id]`, `/reservations`):** Pick an available date and time slot based on dealership working hours, and manage or cancel reservations.
  - **Wishlist (`/saved-cars`):** Save favorite cars for later.
  - **Sell / Trade-In & Services (`/sell-or-trade`, `/services`, `/track-request`):** Submit a car for trade-in/sale valuation, book maintenance services, and track request status using a reference ID.

- **For Dealership Admins (`/admin/*`):**
  - **Dashboard & Reports (`/admin`, `/admin/reports`, `/admin/logs`):** Monitor inventory, bookings, revenue/activity reports, and system logs.
  - **Car & Inspection Management (`/admin/cars`, `/admin/cars/create`, `/admin/cars/[id]/edit`, `/admin/cars/inspection`):** Add, edit, or remove cars (with Supabase image storage and AI spec extraction) and manage vehicle inspection reports.
  - **Operations Management:** Handle test drive bookings (`/admin/test-drives`), customer inquiries (`/admin/inquiries`), service appointments (`/admin/services`), trade-in requests (`/admin/trade-ins`), user roles (`/admin/users`), and dealership profile & working hours (`/admin/settings`).

---

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js `16.4.6` (App Router, Turbopack, Standalone output) |
| **UI** | React `19.3.1`, Tailwind CSS `4`, Radix UI, Lucide Icons |
| **Database & ORM** | PostgreSQL, Prisma `6.19.3` (client generated to `lib/generated/prisma`) |
| **Auth & Storage** | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) |
| **AI & Security** | Google Gemini (`@google/generative-ai`), Arcjet (`@arcjet/next`) |
| **Testing** | Vitest + `@vitest/coverage-v8` |
| **DevOps** | Docker (Multi-stage), Docker Compose, GitHub Actions + Trivy |

---

## 📁 Project Structure

```text
front/
├── actions/                  # Next.js Server Actions (cars, test-drive, admin, assistant, etc.)
├── app/                      # App Router pages & API routes
│   ├── (admin)/admin/        # Admin dashboard, cars, inspections, bookings, users, settings
│   ├── (auth)/               # Sign-in / Sign-up pages
│   ├── (main)/               # Cars listing/details, compare, finance, test-drive, services, track-request
│   └── api/                  # REST API route handlers (/api/auth/*, /api/similar-cars)
├── components/               # Reusable UI & car components
├── hooks/                    # Custom React hooks
├── lib/                      # Prisma client, Supabase clients, Arcjet, helpers
├── prisma/                   # Prisma schema (schema.prisma)
├── tests/                    # Vitest unit, integration, fixtures, and e2e template
├── .github/workflows/        # GitHub Actions CI/CD (ci-cd.yml, staging.yml)
├── Dockerfile                # Multi-stage Dockerfile (dev & runner targets)
├── docker-compose.yml        # Production compose (Next.js + PostgreSQL)
├── docker-compose.dev.yml    # Development compose with hot reload
├── docker-compose.prod.yml   # Server compose pulling pre-built Docker Hub image
└── .env.example              # Environment variables template
```

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites
- **Node.js** `20.9+` (recommended: `22 LTS`)
- **PostgreSQL** database (local or hosted, e.g., Supabase / Neon)

### 2. Installation & Environment Setup
```bash
# Install dependencies (also runs prisma generate via postinstall)
npm install

# Create your environment file
cp .env.example .env
```
Update `.env` with your actual credentials (`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ARCJET_KEY`, `GEMINI_API_KEY`).

### 3. Database Sync & Run
```bash
# Push Prisma schema to PostgreSQL
npx prisma db push

# Start development server (Turbopack)
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🐳 Running with Docker

### Development (Hot Reload)
```bash
docker compose -f docker-compose.dev.yml up --build
```

### Production (Local Build)
```bash
docker compose up -d --build
```

To push the Prisma schema to the Docker PostgreSQL container for the first time:
```bash
docker compose -f docker-compose.dev.yml run --rm app npx prisma db push
```

To stop containers:
```bash
docker compose down
```

---

## 🧪 Testing & Linting

```bash
# Run all unit & integration tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report (80% threshold)
npm run test:coverage

# Run ESLint
npm run lint
```

---

## 🔄 CI/CD (GitHub Actions)

Workflows are configured in `.github/workflows/`:
- **`ci-cd.yml`**: Runs ESLint, Vitest coverage, Docker build, and **Trivy** security scan on every push/PR to `main`. On `push` to `main`, pushes the image to Docker Hub and deploys via SSH when server secrets are configured.
- **`staging.yml`**: Runs tests and deploys `:staging` image on pushes to `develop`.

### Required GitHub Secrets
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (build-time)
- `DOCKERHUB_USERNAME` & `DOCKERHUB_TOKEN` (optional, for pushing images)
- `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_PORT` (optional, for VPS deployment)
