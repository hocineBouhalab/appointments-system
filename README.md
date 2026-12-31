# Nexus Tech

![Nexus Tech salon dashboard](docs/images/main-screen.png)

Cloud-based appointment booking and salon management for salons and service businesses.

## Live Demo

- Demo: [bookingsystem.nexustec.xyz](https://bookingsystem.nexustec.xyz)
- Status: In progress — currently used by two paying salons

## Features

- Public booking flow for appointments, packages, and gift cards.
- Salon dashboard for managing appointments, services, clients, workers, and reports.
- Sequential multi-service scheduling with availability checks for each assigned worker.
- Redis-based coordination for booking requests with the same business, date, and start time.
- Prisma transactions for atomic database writes during booking.
- JWT authentication, role-aware authorization, request validation, and rate limiting.
- Platform superadmin tools for account oversight, safe archiving, subscription management, homepage placement, and audit history.
- Real-time appointment updates through Socket.IO.
- Loyalty program, promo codes, offers, and gift-card management.

## Screenshots

### Salon Dashboard

![Nexus Tech salon dashboard showing booking and client metrics](docs/images/main-screen.png)

### Public Booking

![Nexus Tech public customer booking page](docs/images/booking-flow.png)

### Appointment Management

![Nexus Tech daily appointment management view](docs/images/appointments.png)

### Services

![Nexus Tech salon services and category management](docs/images/services.png)

## Tech Stack

- Frontend: React 19, Vite, Tailwind CSS 4, Zustand, Axios
- Backend: Node.js, Express 5, TypeScript, Socket.IO, Zod
- Database: PostgreSQL 16, Prisma 7
- Cache and coordination: Redis 7, ioredis
- Background jobs: BullMQ
- Testing: Vitest, Supertest, ESLint
- Deployment and local infrastructure: Docker, Docker Compose
- CI: GitHub Actions (build, tests, lint, dependency audit, and Docker image build; not CD)

## Architecture

The React application calls the Express API over HTTP and receives live updates through Socket.IO. The API validates requests, applies business rules, and uses Prisma to access PostgreSQL. Redis supports rate limiting, token revocation, and booking coordination. BullMQ and Redis are used for background service-colorization jobs.

```mermaid
flowchart LR
    Browser[React frontend<br/>Vite · Zustand] -->|HTTP API| API[Express API<br/>TypeScript]
    Browser <-->|Socket.IO| API
    API --> Routes[Routes and middleware<br/>Auth · Zod validation]
    Routes --> Logic[Controllers and services<br/>Booking · Availability · Pricing]
    Logic -->|Prisma| DB[(PostgreSQL)]
    API -->|Locks · rate limits · token revocation| Redis[(Redis)]
    API -->|BullMQ jobs| Queue[Background queue]
    Queue --> Worker[Background worker]
    Worker -->|Prisma| DB
    Queue --> Redis
```

### Booking coordination scope

The Redis lock coordinates requests with the exact same business, date, and start time. It uses a fixed seven-second TTL and is not renewed; it does not by itself detect overlapping appointments with different start times. If Redis is unavailable, the current lock helper fails open and allows booking to continue. Prisma transactions keep related writes atomic, but they are not a substitute for a database-level schedule-conflict constraint.

## Getting Started

### Requirements

- Node.js 22 or later and npm 10 or later.
- Docker Desktop with Docker Compose for local PostgreSQL and Redis.
- Git.

The Dockerfile and GitHub Actions currently use Node.js 22. `npm ci` may report an `EBADENGINE` warning because the legacy Firebase migration utility depends on a Firebase package that declares Node.js 24.12 or later.

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/hocinuesse/appointments-system.git
   cd appointments-system
   ```

2. Install backend and frontend dependencies:

   ```bash
   cd backend
   npm ci
   cd ../frontend
   npm ci
   ```

3. Configure the backend environment:

   ```bash
   cd ../backend
   cp .env.example .env
   ```

   On PowerShell, use `Copy-Item .env.example .env`. Update the local database credentials and JWT secrets in `.env`; do not commit real secrets.

4. Start PostgreSQL and Redis from the `backend` directory:

   ```bash
   docker compose up -d postgres redis
   ```

5. Apply migrations to a new local database and optionally seed disposable development data:

   ```bash
   cd backend
   npx prisma migrate deploy
   npx prisma db seed
   ```

   Seeding is optional and should only be used with a disposable local or test database, never production. Do not run migrations against an existing production database without first confirming its migration history and backup.

### Creating the first superadmin (local/test database)

There is no default superadmin account or public superadmin signup. After confirming that `DATABASE_URL` points to the intended local/test database and applying migrations, set these variables only in the current shell:

- `SUPERADMIN_EMAIL`
- `SUPERADMIN_PASSWORD` (at least 14 characters)
- `SUPERADMIN_BOOTSTRAP_TARGET=test`
- `SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE` (the exact database name from `DATABASE_URL`)
- `SUPERADMIN_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPERADMIN`

In PowerShell, run from `backend/`:

```powershell
$env:SUPERADMIN_EMAIL = Read-Host "Superadmin email"
$secret = Read-Host "Superadmin password (14+ characters)" -AsSecureString
$env:SUPERADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", $secret).Password
$env:SUPERADMIN_BOOTSTRAP_TARGET = "test"
# Set this to the exact database name in your local DATABASE_URL.
$env:SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE = "appointmentSaaS_db"
$env:SUPERADMIN_BOOTSTRAP_CONFIRM = "CREATE_FIRST_SUPERADMIN"
try {
  npm run superadmin:create
} finally {
  Remove-Item Env:SUPERADMIN_PASSWORD, Env:SUPERADMIN_EMAIL, Env:SUPERADMIN_BOOTSTRAP_TARGET, Env:SUPERADMIN_BOOTSTRAP_CONFIRM_DATABASE, Env:SUPERADMIN_BOOTSTRAP_CONFIRM -ErrorAction SilentlyContinue
  $secret = $null
}
```

Run the command from the host terminal. If the local Compose URL uses host `postgres`, the script connects to the same database through `localhost:5433`. The command accepts only local database hosts, refuses to overwrite an existing account or create a second superadmin, and never prints the password. It is intentionally test-only; production account creation requires a separately reviewed process. Keep the password out of source control and chat.

6. Start the backend and frontend in separate terminals:

   ```bash
   # Terminal 1
   cd backend
   npm run dev
   ```

   ```bash
   # Terminal 2
   cd frontend
   cp .env.example .env.local
   npm run dev
   ```

   On PowerShell, use `Copy-Item .env.example .env.local` for the frontend environment file. Open [http://localhost:5173](http://localhost:5173).

### Environment Variables

Use the example files as templates: [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example). Replace placeholders locally and never put real credentials in the repository.

| Variable | Description | Example |
|---|---|---|
| `PORT` | Backend HTTP port | `5001` |
| `NODE_ENV` | Backend runtime mode | `development` |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated | `http://localhost:5173` |
| `POSTGRES_USER` | Local Compose database user | `postgres` |
| `POSTGRES_PASSWORD` | Local Compose database password | `replace-with-a-local-password` |
| `POSTGRES_DB` | Local Compose database name | `appointmentSaaS_db` |
| `DATABASE_URL` | Prisma PostgreSQL connection string; use host port `5433` locally | `postgresql://postgres:<password>@localhost:5433/appointmentSaaS_db?schema=public` |
| `REDIS_URL` | Redis connection string; use host port `6380` locally | `redis://localhost:6380` |
| `REDIS_PORT` | Redis port setting | `6380` |
| `JWT_ACCESS_SECRET` | Secret used to sign access tokens | Generate a unique local secret |
| `JWT_REFRESH_SECRET` | Separate secret used to sign refresh tokens | Generate a different unique local secret |
| `VITE_API_URL` | Frontend API base URL | `http://localhost:5001/api/v1` |
| `VITE_SOCKET_URL` | Optional Socket.IO server URL | `http://localhost:5001` |

Inside Docker Compose, the backend connects to PostgreSQL and Redis by their service names and container ports (`postgres:5432` and `redis:6379`). The host ports `5433` and `6380` are for local tools and processes running outside Docker.

## Project Structure

```text
appointments-system/
├── .github/workflows/       # GitHub Actions CI
├── backend/
│   ├── prisma/               # Prisma schema, migrations, and seed
│   ├── scripts/              # Migration utilities and guarded superadmin bootstrap
│   ├── src/
│   │   ├── controllers/      # HTTP request handlers
│   │   ├── lib/              # Prisma, Redis, Socket.IO, and logging
│   │   ├── middlewares/      # Auth, validation, health, and rate limiting
│   │   ├── queues/           # BullMQ queue definitions
│   │   ├── routes/           # Express API routes
│   │   ├── services/         # Booking, availability, loyalty, and pricing logic
│   │   ├── utils/            # Shared utilities and error handling
│   │   ├── validations/      # Zod request schemas
│   │   ├── workers/          # Background job processors
│   │   └── __tests__/        # Vitest and API tests
│   ├── docker-compose.yml    # Local PostgreSQL, Redis, and backend services
│   └── Dockerfile            # Backend container build
└── frontend/
    ├── public/               # Static assets
    └── src/
        ├── api/              # API clients
        ├── component/        # Dashboard, booking, and UI components
        ├── hooks/            # Shared React hooks
        ├── services/          # Frontend services and utilities
        └── store/             # Zustand stores
```

## Available Scripts

Run backend commands from `backend/` and frontend commands from `frontend/`.

| Command | Description |
|---|---|
| `npm run dev` (backend) | Start the API with TypeScript watch mode |
| `npm run build` (backend) | Generate Prisma Client and compile TypeScript |
| `npm start` (backend) | Start the compiled API |
| `npm test` (backend) | Run backend tests once |
| `npm run test:watch` (backend) | Run backend tests in watch mode |
| `npm run test:coverage` (backend) | Run backend tests with coverage |
| `npm run superadmin:create` (backend) | Create the first superadmin on a confirmed local/test database |
| `npx prisma migrate deploy` (backend) | Apply pending migrations |
| `npx prisma db seed` (backend) | Seed development/test data |
| `npm run dev` (frontend) | Start the Vite development server |
| `npm run build` (frontend) | Create the frontend production build |
| `npm run lint` (frontend) | Run ESLint |
| `npm run preview` (frontend) | Preview the production build locally |

## Testing

Run the backend test suite with:

```bash
cd backend
npm test
```

The Vitest and Supertest suite includes request validation, authentication and API behavior, appointment availability and scheduling, booking deduplication, loyalty rules, and gift-card formatting. The frontend is checked with `npm run lint` and `npm run build` from `frontend/`. GitHub Actions runs backend tests with PostgreSQL and Redis services and verifies the backend Docker build.

## Known Limitations

- The Redis booking lock only coordinates requests sharing the same business, date, and start time; it does not guarantee that all overlapping time ranges are conflict-free.
- The lock has a fixed seven-second TTL, is not renewed, and the current helper allows booking to continue if Redis is unavailable.
- A Firebase migration utility remains in the repository for legacy data. Its presence does not indicate whether a particular production dataset has been migrated.
- The current Node.js 22 build may show an `EBADENGINE` warning for a transitive Firebase compatibility package that declares Node.js 24.12 or later.
- Real application screenshots and a published case study have not been added yet.

## Roadmap

- Add current, sanitized screenshots of the dashboard, booking flow, appointments, and services pages.
- Publish a case study describing the product, architecture, and measured results.
- Review booking-conflict handling for overlapping time ranges and Redis failure behavior.
- Align the Node.js version used by local development, CI, Docker, and dependencies.

## Author
- Name: Hocine Bouhalab
- GitHub: [https://github.com/hocineBouhalab](https://github.com/hocineBouhalab)
- Repository: [https://github.com/hocineBouhalab/E-commerce-SaaS](https://github.com/hocineBouhalab/appointments-system)
