# 🚗 CarsAI — AI-Powered Car Marketplace & Dealership Platform

**CarsAI** is an intelligent, full-stack car dealership and marketplace platform. It makes buying, comparing, financing, selling, and servicing a car effortless for customers—while giving dealership owners a complete control center to run their entire business.

---

## 🌟 What Does CarsAI Do?

### For Car Buyers & Owners

- **Find the Right Car Easily:** Search by brand, price, fuel type, transmission, or body style—or simply **upload a photo of any car** and let AI recognize it and show matching vehicles available in the showroom.
- **Ask the AI Assistant:** Chat with a built-in AI assistant to get personalized car recommendations based on your needs and budget.
- **Compare & Plan Your Budget:** Compare multiple cars side by side, check inspection details and reviews, and estimate monthly installments with the built-in finance calculator.
- **Book a Test Drive Online:** Pick an available date and time slot that fits the showroom's working hours, and manage or cancel your reservations anytime.
- **Save Favorites:** Keep a personal wishlist of cars you like.
- **Sell, Trade-In & Book Maintenance:** Submit your current car's details and photos for a trade-in/sale valuation, schedule service appointments, and track your request status using a reference number.

### For Dealership Owners & Admins

- **All-in-One Management Portal:** Add, edit, or remove cars, upload photos, and manage vehicle inspection reports from one dashboard.
- **Customer & Booking Operations:** Review and update test drive bookings, customer inquiries, service appointments, and trade-in requests.
- **Business Insights & Settings:** Monitor reports and activity logs, manage user roles, and configure showroom profile details and working hours.

---

## 🧠 Engineering Highlights (For Developers)

This project is built with production-ready architecture, automated testing, containerization, and CI/CD:

- **Modern Full-Stack Next.js 16:** Built on App Router with Turbopack, Server Actions (`actions/`), REST API route handlers (`app/api/`), and `output: "standalone"` for minimal production container builds.
- **AI-Powered Features (Google Gemini):** Image recognition for car search/spec extraction and an interactive AI assistant (`actions/assistant.js`, `actions/home.js`).
- **Database & Auth:** **PostgreSQL** with **Prisma ORM** (`prisma/schema.prisma`, custom client output in `lib/generated/prisma`), **Supabase** for authentication & image storage, and **Arcjet** for security/rate limiting.
- **Automated Testing & Coverage (Vitest):**
  - **51 unit & integration tests** across **7 test suites** (`tests/unit/`, `tests/integration/`) with isolated mocks and reusable fixtures (`tests/fixtures/`).
  - Enforced **80% coverage thresholds** (`93.95%` line coverage, `100%` function coverage achieved).
- **Containerization (Docker):**
  - **Multi-stage `Dockerfile`** on `node:22-alpine` with separate `dev` (hot reload) and `runner` (minimal production, non-root `nextjs` user, built-in `HEALTHCHECK`) targets.
  - Ready-to-run Compose files for **Development** (`docker-compose.dev.yml`), **Local Production** (`docker-compose.yml`), and **Server Registry Pull** (`docker-compose.prod.yml`).
- **CI/CD Pipeline (GitHub Actions):**
  - **`ci-cd.yml`:** Runs ESLint, Vitest + coverage, Docker Buildx (with GitHub Actions cache), **Trivy** container vulnerability scanning, Docker Hub image publishing (`latest` + `<sha>`), and zero-downtime SSH VPS deployment with automatic health-check rollback.
  - **`staging.yml`:** Dedicated pipeline for the `develop` branch deploying `:staging` builds.

---

## 🛠️ Tech Stack

| Layer              | Technology                                                              |
| ------------------ | ----------------------------------------------------------------------- |
| **Framework**      | Next.js `16.4.6` (App Router, Turbopack, Standalone)                    |
| **Frontend**       | React `19.3.1`, Tailwind CSS `4`, Radix UI, Lucide Icons, Redux Toolkit |
| **Database & ORM** | PostgreSQL, Prisma `6.19.3`                                             |
| **Auth & Storage** | Supabase (`@supabase/ssr`, `@supabase/supabase-js`)                     |
| **AI & Security**  | Google Gemini (`@google/generative-ai`), Arcjet (`@arcjet/next`)        |
| **Testing & Lint** | Vitest, `@vitest/coverage-v8`, ESLint `9`                               |
| **DevOps**         | Docker, Docker Compose, GitHub Actions, Trivy                           |

---

## 📁 Project Structure

```text
front/
├── actions/                  # Server Actions (cars, test-drive, admin, assistant, trade-in, etc.)
├── app/
│   ├── (admin)/admin/        # Admin portal (dashboard, cars, inspections, bookings, users, settings)
│   ├── (auth)/               # Sign-in & sign-up routes
│   ├── (main)/               # Customer pages (cars, compare, finance, test-drive, services, track-request)
│   └── api/                  # API routes (/api/auth/me, /api/auth/callback, /api/similar-cars)
├── components/               # Reusable UI & car domain components
├── hooks/                    # Custom React hooks (useAuth, useCompare, useFetch, etc.)
├── lib/                      # Prisma client, Supabase SSR/Admin clients, Arcjet, helpers
├── prisma/                   # Database schema (schema.prisma)
├── tests/                    # Unit, integration, fixtures, and E2E Playwright template
├── .github/workflows/        # CI/CD pipelines (ci-cd.yml, staging.yml)
├── Dockerfile                # Multi-stage build (dev & non-root production runner)
├── docker-compose.yml        # Production stack (Next.js + PostgreSQL)
├── docker-compose.dev.yml    # Development stack with hot reload
├── docker-compose.prod.yml   # VPS production stack pulling from Docker Hub
└── .env.example              # Environment variables template
```

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites

- **Node.js** `20.9+` (recommended: `22 LTS`)
- **PostgreSQL** database (local or hosted, e.g., Supabase / Neon)

### 2. Install & Configure

```bash
# Install dependencies (also generates Prisma client via postinstall)
npm install

# Copy environment template and fill in your credentials
cp .env.example .env
```

### 3. Sync Database & Run

```bash
npx prisma db push
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## 🐳 Running with Docker

```bash
# Development (Hot Reload)
docker compose -f docker-compose.dev.yml up --build

# Production (Local Build)
docker compose up -d --build

# Push Prisma schema to Docker PostgreSQL (first-time setup)
docker compose -f docker-compose.dev.yml run --rm app npx prisma db push

# Stop containers
docker compose down
```

---

## 🧪 Testing & Linting

```bash
npm test                # Run all unit & integration tests
npm run test:watch      # Run tests in watch mode
npm run test:coverage   # Run tests with coverage report (80% threshold)
npm run lint            # Run ESLint
```

---

## 🔄 CI/CD (GitHub Actions)

- **Main Pipeline (`.github/workflows/ci-cd.yml`):**
  - Triggers on `push` and `pull_request` to `main`.
  - Runs `lint-and-test` → `build-and-scan` (Docker + Trivy) → `deploy` (on `push` to `main` only).
- **Staging Pipeline (`.github/workflows/staging.yml`):**
  - Triggers on `push` to `develop` and publishes `:staging` images.

### GitHub Secrets

| Secret                                                | Purpose                                                |
| ----------------------------------------------------- | ------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`                            | Required at Docker build time for client bundle        |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                       | Required at Docker build time for client bundle        |
| `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`               | Optional — enables pushing images to Docker Hub        |
| `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_PORT` | Optional — enables automated VPS deployment & rollback |
