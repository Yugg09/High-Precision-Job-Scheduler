# HP Job Scheduler

Production-grade Node.js backend foundation (TypeScript + Express + Docker + PostgreSQL + Redis).

This repository currently contains **project setup only** — no business logic, routes (beyond health), controllers, or database wiring yet.

---

## Stack

| Layer        | Choice                          |
| ------------ | ------------------------------- |
| Runtime      | Node.js 20+                     |
| Language     | TypeScript (strict)             |
| HTTP         | Express                         |
| Database     | PostgreSQL 17                   |
| Cache/Broker | Redis 7                         |
| Containers   | Docker + Docker Compose         |
| Quality      | ESLint 9 + Prettier             |

---

## Generated files (what each one does)

| File                 | Purpose                                                                 |
| -------------------- | ----------------------------------------------------------------------- |
| `package.json`       | Dependencies, scripts (`dev`, `build`, `start`, `lint`, `format`)       |
| `tsconfig.json`      | Strict TypeScript compiler settings; emits to `dist/`                   |
| `.gitignore`         | Keeps `node_modules`, `dist`, `.env`, and local junk out of git         |
| `.env.example`       | Documented env template — copy to `.env` before running                 |
| `docker-compose.yml` | Local stack: PostgreSQL, Redis, and the API with healthchecks           |
| `Dockerfile`         | Multi-stage image: `development`, `builder`, and lean `production`      |
| `.dockerignore`      | Shrinks build context; blocks secrets from entering the image           |
| `eslint.config.mjs`  | ESLint flat config + TypeScript rules; Prettier conflict rules off      |
| `.prettierrc`        | Shared formatting rules                                                 |
| `.prettierignore`    | Paths Prettier should skip                                              |
| `src/index.ts`       | Minimal Express boot + `/health` endpoint                               |

---

## Prerequisites

- Node.js **>= 20**
- npm **>= 10**
- Docker Desktop (for Compose)

---

## PostgreSQL in Docker (Module 3.1)

Module 3.1 runs PostgreSQL inside Docker with a persistent volume, health check, and credentials from `.env`. pgAdmin is included for local inspection. The Node.js app does **not** connect to PostgreSQL yet — this step verifies infrastructure only.

```bash
# 1. Create your local env file (required — compose reads POSTGRES_* from .env)
cp .env.example .env

# 2. Start PostgreSQL + pgAdmin in the background
docker compose up -d

# 3. Confirm containers are running (postgres should show "healthy")
docker compose ps

# 4. Inspect PostgreSQL logs if startup fails or health check stalls
docker compose logs postgres
```

**pgAdmin:** open [http://localhost:5050](http://localhost:5050) (default login from `.env.example`: `admin@local.dev` / `admin`). Register a server with:

| Field    | Value                                      |
| -------- | ------------------------------------------ |
| Host     | `postgres` (Docker network hostname)       |
| Port     | `5432`                                     |
| Database | value of `POSTGRES_DB` in `.env`           |
| Username | value of `POSTGRES_USER` in `.env`         |
| Password | value of `POSTGRES_PASSWORD` in `.env`     |

**Host CLI:** connect from your machine with `psql` using `POSTGRES_HOST=localhost` and `POSTGRES_PORT` from `.env`.

To start only database tooling without the API:

```bash
docker compose up -d postgres pgadmin
```

---

## Quick start (local Node)

```bash
# 1. Install dependencies
npm install

# 2. Create your local env file
cp .env.example .env

# 3. Start Postgres + Redis (optional if you only need the HTTP shell)
docker compose up postgres redis -d

# 4. Run the API with hot reload
npm run dev
```

Health check: [http://localhost:3000/health](http://localhost:3000/health)

---

## Quick start (full Docker stack)

```bash
cp .env.example .env
docker compose up --build
```

---

## Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Hot-reload via `tsx watch`           |
| `npm run build`      | Compile TypeScript → `dist/`         |
| `npm start`          | Run compiled production build        |
| `npm run lint`       | ESLint                               |
| `npm run lint:fix`  | ESLint with auto-fix               |
| `npm run format`     | Prettier write                       |
| `npm run format:check` | Prettier check (CI-friendly)       |
| `npm run typecheck`  | `tsc --noEmit`                       |

---

## Production image

```bash
docker build --target production -t hp-job-scheduler:latest .
```

Runs as a non-root user and ships only compiled JS + production dependencies.

---

## What is intentionally NOT included yet

- Controllers / routes / Clean Architecture folders
- Database migrations or ORM clients
- Redis / BullMQ workers
- Authentication
- Business / domain logic

Those layers will be added in subsequent setup steps.
