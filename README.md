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
| Database     | PostgreSQL 16                   |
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
