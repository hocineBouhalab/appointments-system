# Nexus Tech — SaaS Booking Platform

> A production-ready multi-tenant booking management system for salons, spas, and beauty businesses.  
> Built with **Node.js / Express 5 / TypeScript / PostgreSQL / Redis / React 19**.

![CI Pipeline](https://github.com/hocinuesse/appointments-system/actions/workflows/ci.yml/badge.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-316192?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

---

## 🧭 Overview

Nexus Tech is a full-stack SaaS application currently serving **2 real clients** with over **2,700 bookings** and **1,000+ client profiles** in production.

This repository is the **PostgreSQL/Redis migration branch** — a complete rewrite of the production Firebase backend into a traditional VPS-deployable stack.

### Key Features

| Feature | Details |
|---|---|
| 🔐 **Multi-tenant Auth** | JWT (HttpOnly Cookie) + refresh token rotation + Redis token blacklist |
| 📅 **Appointment Booking** | Multi-service, package, and gift card bookings with concurrent-safe slot locking |
| 🔒 **Double-booking Prevention** | Distributed Redis lock (Redlock pattern) prevents race conditions |
| 💎 **Loyalty Program** | Configurable tier system — visit-count based, with same-day deduplication logic |
| 🎁 **Gift Cards & Packages** | Full lifecycle management with pricing engine |
| 🏷️ **Promo Codes & Offers** | Time-limited discount engine with promo code redemption |
| 🌐 **Public Booking API** | No-auth widget endpoint for client-facing booking flows |
| 📊 **Reports Dashboard** | Revenue and booking analytics per business |
| 🔔 **Real-time Notifications** | Socket.IO for live appointment status updates |
| 👥 **Worker Management** | Staff scheduling, specializations, and availability calendar |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     React 19 (Vite)                      │
│         Zustand · Tailwind CSS 4 · Axios                 │
│      HttpOnly Cookie Auth + Auto Token Refresh           │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP + WebSocket
┌──────────────────────▼──────────────────────────────────┐
│              Express 5 + TypeScript API                   │
│                                                          │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────┐  │
│  │  Auth Layer │  │  Zod Schemas │  │  Rate Limiter  │  │
│  │  (JWT+Redis)│  │  Validation  │  │ (Redis-backed) │  │
│  └─────────────┘  └──────────────┘  └────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │           Booking Pipeline Service                  │  │
│  │  resolveClient → resolveItems → pricing →          │  │
│  │  Redis Distributed Lock → create → notifications   │  │
│  └────────────────────────────────────────────────────┘  │
└──────┬───────────────────────────────────┬───────────────┘
       │ Prisma 7 ORM                      │ ioredis
┌──────▼──────────┐              ┌─────────▼──────────────┐
│  PostgreSQL 16  │              │       Redis 7           │
│  (Docker :5433) │              │ Token Blacklist         │
│  Multi-tenant   │              │ Distributed Lock        │
│  IDOR protected │              │ Rate Limiting           │
└─────────────────┘              └────────────────────────┘
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites

- **Docker Desktop** (for PostgreSQL + Redis)
- **Node.js 20+**
- **npm 10+**

### 1. Clone & Install

```bash
git clone https://github.com/hocinuesse/appointments-system.git
cd appointments-system
git checkout feature/backend-integration

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Configure Environment

```bash
# Backend environment
cd backend
cp .env.example .env
# Edit .env with your values (JWT secrets, DB URL, Redis URL)
```

Required variables:

```env
PORT=5001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DATABASE_URL=postgresql://postgres:bh22bh22@localhost:5433/appointmentSaaS_db?schema=public
REDIS_URL=redis://localhost:6380
REDIS_PORT=6380
JWT_ACCESS_SECRET=your_access_secret_min_32_chars
JWT_REFRESH_SECRET=your_refresh_secret_min_32_chars
```

### 3. Start Docker Services

```bash
# From project root (where docker-compose.yml is located)
docker compose up -d

# Verify containers are running
docker ps
# Expected: appointmentSaaS_postgres (Up) | appointmentSaaS_redis (Up)
```

### 4. Database Setup & Seeding

```bash
cd backend

# Run migrations
npx prisma migrate deploy

# Seed with demo data
npx prisma db seed
```

After seeding, the following demo account is available:

```
Email:    demo@nexus.com
Password: Password123!
Business: Nexus Beauty Lounge
```

### 5. Start the Application

```bash
# Terminal 1 — Backend (port 5001)
cd backend
npm run dev

# Terminal 2 — Frontend (port 5173)
cd frontend
npm run dev
```

Open: **http://localhost:5173**

### 6. Verify Health

```bash
curl http://localhost:5001/api/health
# Expected: { "database": "UP", "redis": "UP" }
```

---

## 🧪 Running Tests

```bash
cd backend

# Run all tests once
npm test

# Watch mode (re-runs on file change)
npm run test:watch

# With coverage report
npm run test:coverage
```

**Test suite: 50 tests across 4 files**

| File | Coverage |
|---|---|
| `validation.test.ts` | Zod schema guards — appointment, package, gift card, service |
| `loyalty.test.ts` | Loyalty tier evaluation logic + same-day deduplication |
| `api.auth.test.ts` | Auth API — login, register, protected routes |
| `api.appointments.test.ts` | Appointment API — validation guards, public booking |

---

## 📋 API Overview

| Route | Auth | Description |
|---|---|---|
| `POST /api/v1/auth/login` | ❌ | Login and receive JWT cookie |
| `POST /api/v1/auth/register` | ❌ | Register new business account |
| `POST /api/v1/auth/refresh` | ❌ | Refresh access token |
| `GET /api/v1/auth/me` | ✅ | Get current user profile |
| `GET /api/v1/appointments` | ✅ | List appointments for business |
| `POST /api/v1/appointments` | ✅ | Create appointment (with Redis lock) |
| `GET /api/v1/clients` | ✅ | List clients |
| `GET /api/v1/services` | ✅ | List services and categories |
| `GET /api/v1/workers` | ✅ | List staff members |
| `GET /api/v1/loyalty` | ✅ | Loyalty program config |
| `GET /api/v1/reports` | ✅ | Business analytics |
| `POST /api/v1/public/:businessId/book` | ❌ | Public booking (widget) |
| `GET /api/health` | ❌ | Health check |

---

## 🔧 Available Scripts

### Backend (`/backend`)

| Command | Description |
|---|---|
| `npm run dev` | Start dev server with hot reload (tsx watch) |
| `npm run build` | Compile TypeScript → `dist/` |
| `npm start` | Start compiled production server |
| `npm test` | Run test suite (vitest) |
| `npm run test:coverage` | Run tests with coverage report |
| `npx prisma studio` | Open Prisma DB GUI |
| `npx prisma db seed` | Seed database with demo data |
| `npx prisma migrate dev` | Create and apply new migration |

### Frontend (`/frontend`)

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server (port 5173) |
| `npm run build` | Production build → `dist/` |
| `npm run lint` | ESLint check (0 errors, warnings only) |
| `npm run preview` | Preview production build locally |

---

## 🛡️ Security Notes

- **Authentication:** HttpOnly JWT cookies (not localStorage) — prevents XSS token theft
- **Authorization:** `protect` middleware validates token + Redis blacklist on every request
- **IDOR Protection:** All queries are scoped to `businessId` from the authenticated user's token — tenants cannot access each other's data
- **Input Validation:** Zod schemas on all write endpoints with `.refine()` cross-field validation
- **Rate Limiting:** Redis-backed global rate limiter via `express-rate-limit`
- **Token Blacklisting:** Logout invalidates tokens server-side via Redis (not just cookie deletion)

> **Note:** This is a portfolio/interview project. A full security audit is recommended before handling sensitive production data.

---

## 🏢 Project Status

| Component | Status |
|---|---|
| Backend API | ✅ Complete (TypeScript, 0 build errors) |
| Frontend UI | ✅ Complete (React 19, 0 lint errors) |
| Database Schema | ✅ Complete (Prisma, PostgreSQL) |
| Test Suite | ✅ 50/50 tests passing |
| Docker Compose | ✅ PostgreSQL 16 + Redis 7 |
| Demo Data (Seed) | ✅ Available via `npx prisma db seed` |
| Firebase Migration | ⏳ Pending (VPS deployment phase) |
| Production Deploy | ⏳ Pending (target: VPS) |

---

## 📁 Project Structure

```
Booking-PR/
├── backend/
│   ├── src/
│   │   ├── __tests__/        # Vitest test suite
│   │   ├── config/           # JWT auth helpers
│   │   ├── controllers/      # Route handlers
│   │   ├── lib/              # Prisma, Redis, Socket.IO, Logger
│   │   ├── middlewares/      # Auth, validation, rate limiting
│   │   ├── routes/           # Express routers
│   │   ├── services/         # Business logic (booking pipeline, loyalty, pricing)
│   │   ├── types/            # TypeScript type extensions
│   │   ├── utils/            # Error handling, phone utils
│   │   ├── validations/      # Zod schemas
│   │   └── server.ts         # App entry point
│   ├── prisma/
│   │   ├── schema.prisma     # Database schema
│   │   └── seed.ts           # Demo data seeder
│   ├── docker-compose.yml    # PostgreSQL + Redis
│   ├── .env.example          # Environment variables template
│   └── vitest.config.ts      # Test configuration
└── frontend/
    ├── src/
    │   ├── api/              # Axios API clients
    │   ├── component/        # React components
    │   ├── pages/            # Route-level pages
    │   └── store/            # Zustand state management
    └── vite.config.js
```

---

## 🔄 Continuous Integration (CI)

This repository includes an automated quality assurance pipeline via **GitHub Actions** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

- **Backend CI Job:** Verifies TypeScript compilation (`tsc`) and executes the Vitest unit test suite (validation schemas, loyalty rules, and deduplication logic).
- **Frontend CI Job:** Runs ESLint validation (enforcing 0 errors) and verifies the Vite production build.

---

## 🤝 Tech Stack

**Backend:** Node.js · Express 5 · TypeScript · Prisma 7 · PostgreSQL 16 · Redis 7 · Socket.IO 4 · Zod · Pino · BullMQ · Vitest

**Frontend:** React 19 · Vite 7 · Zustand · Tailwind CSS 4 · Axios

**DevOps & Infrastructure:** Docker · Docker Compose · GitHub Actions CI · Nginx · PM2

---

*Built by [Hocine](https://github.com/hocinuesse) — Full-Stack Developer*
