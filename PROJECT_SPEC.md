# High Precision Distributed Job Scheduler — Project Specification

**Document type:** Internal engineering design specification  
**Status:** Draft  
**Audience:** Backend engineers, platform engineers, technical leads  
**Scope:** Product intent, architecture boundaries, engineering standards, and delivery milestones — not implementation detail

---

## 1. Project Overview

Modern applications depend on work that must run later, run reliably, and run at scale: billing cycles, notification fan-out, data reconciliation, report generation, and workflow orchestration. Ad-hoc cron jobs, in-process timers, and single-node queues fail under load, lose state on crashes, and cannot guarantee timely execution across a distributed fleet.

The **High Precision Distributed Job Scheduler** addresses this by providing a centralized, fault-tolerant system for scheduling, delaying, executing, retrying, and tracking jobs across many workers. The scheduler must:

- Accept millions of jobs with defined execution times or delays.
- Execute jobs with high temporal accuracy relative to their scheduled time.
- Survive process crashes, network partitions, and partial infrastructure failure without silently dropping work.
- Scale horizontally as job volume and worker capacity grow.
- Offer clear visibility into job lifecycle: pending, scheduled, running, completed, failed, cancelled.

This is not a generic task runner. Precision, durability, and operability at scale are first-class requirements. The system is designed for teams that need production-grade scheduling semantics without building queue infrastructure from scratch on every product surface.

---

## 2. Functional Requirements

### Create Job

- Clients submit a job with a type identifier, payload, scheduling intent (immediate, delayed, or scheduled-at timestamp), and optional metadata (priority, idempotency key, retry policy).
- The API validates input, persists durable job state, and enqueues work for the scheduler pipeline.
- Duplicate submissions with the same idempotency key must not create duplicate executions unless explicitly allowed by policy.

### Execute Job

- Workers claim jobs from the queue and invoke the appropriate handler for the job type.
- Execution must be observable: start time, end time, attempt count, and outcome are recorded.
- Handlers run outside the API process; the API remains a control plane, not an execution plane.

### Delayed Execution

- Jobs may be scheduled to run after a delay or at a specific wall-clock time.
- The scheduler must hold delayed jobs until their trigger time without blocking workers or the API.
- Delayed jobs must survive restarts; scheduling intent is persisted before acknowledgment to the client.

### Retry Failed Jobs

- Failed executions are retried according to a configurable policy (maximum attempts, backoff strategy, retryable vs non-retryable errors).
- Retries must not violate idempotency guarantees where they apply.
- Permanent failures transition to a terminal failed state with retained error context for debugging and alerting.

### Cancel Job

- Clients may cancel jobs that have not yet completed.
- Cancellation must be durable: in-flight work should be cooperatively aborted or marked cancelled when safe, with clear semantics for jobs already running.
- Cancelled jobs must not be retried or re-executed unless explicitly rescheduled as new work.

### Job Status Tracking

- Clients and operators can query job status and history: created, scheduled, active, completed, failed, cancelled.
- Status transitions are authoritative and derived from persisted state, not inferred from ephemeral queue presence alone.
- Audit-friendly records support incident response and customer support workflows.

### Recovery After Crash

- If the API, scheduler service, worker, Redis, or host process crashes, uncompleted work must be recoverable without manual intervention under normal failure modes.
- Stuck or orphaned jobs (e.g., claimed but never completed) must be detectable and recoverable through reconciliation or timeout policies.
- Recovery must favor correctness over speed: no silent loss, no duplicate execution beyond defined idempotency rules.

---

## 3. Non Functional Requirements

### Scalability

- Horizontal scaling of API instances, scheduler components, and workers independent of data volume growth.
- Architecture must support millions of delayed and active jobs without requiring a single bottleneck process.
- Database and queue design must allow partitioning or sharding strategies as load increases.

### Reliability

- Job state is durable before the client receives success for create/cancel operations.
- The system must provide predictable behavior under sustained load and during traffic spikes.
- Operational metrics and health signals must support SLO definition and monitoring.

### Fault Tolerance

- Degraded Redis or transient network failures must not corrupt job state.
- Components may fail independently; the system should continue processing where possible and recover when dependencies return.
- Failure modes must be explicit in design reviews: at-least-once delivery with idempotent handlers where required.

### High Throughput

- Enqueue and dequeue paths must sustain high request rates appropriate for bulk scheduling workloads.
- Batch-oriented APIs or internal batching may be introduced later without rewriting core boundaries.

### Low Latency

- API acknowledgment for job creation should remain low-latency relative to persistence, not relative to job completion.
- Delayed job firing accuracy should meet product-defined precision targets (e.g., seconds-level for most workloads, with documented limits under overload).

### Maintainability

- Clean Architecture boundaries separate domain rules, application orchestration, infrastructure, and delivery mechanisms.
- Code must be readable by engineers onboarding without queue-system expertise.
- Changes to persistence or queue backends should not ripple into domain logic.

### Extensibility

- New job types and handlers can be added without modifying core scheduling machinery.
- Retry policies, scheduling strategies, and observability hooks should be pluggable or configuration-driven over time.
- Future integrations (metrics, tracing, admin UI, multi-tenant quotas) must fit existing layer boundaries.

---

## 4. Tech Stack

| Technology | Role | Why it was chosen |
|------------|------|-------------------|
| **Node.js** | Runtime | Mature async I/O model suited to API and worker workloads; large ecosystem; aligns with team skill base and rapid iteration while meeting production throughput needs. |
| **TypeScript** | Language | Static typing reduces runtime defects in distributed workflows; strict mode enforces contracts across layers; excellent tooling for large codebases. |
| **Express** | HTTP framework | Minimal, well-understood HTTP layer for the control-plane API; easy to compose middleware for validation, auth (future), and observability without framework lock-in. |
| **PostgreSQL** | System of record | ACID durability for job definitions, status history, and reconciliation; strong querying for operations and debugging; proven at scale for workflow metadata. |
| **Redis** | Coordination & queue backing store | Low-latency in-memory structure for queue state, delayed job indexing, and distributed coordination patterns required by high-throughput schedulers. |
| **BullMQ** | Job queue orchestration | Production-hardened Redis-backed queues with delayed jobs, retries, stalled-job recovery, and worker concurrency — reduces bespoke queue code while mapping cleanly to scheduler semantics. |
| **Docker** | Packaging & local parity | Reproducible dev and deploy environments; Compose-based local stack for Postgres, Redis, API, and workers; foundation for CI and production container orchestration. |

The stack deliberately separates **durable truth** (PostgreSQL) from **execution orchestration** (Redis + BullMQ). Neither alone satisfies scheduling at scale; together they support precision, recovery, and operability.

---

## 5. High Level Architecture

The system is organized as a control plane (API + persistence) and an execution plane (queue + workers), with a scheduler-oriented service bridging scheduling intent and queue operations. This section describes responsibilities only — not wiring diagrams or module-level detail.

### Client

- Submits jobs, requests cancellation, and queries status via the HTTP API.
- Treats the scheduler as an external service: no direct access to Redis, BullMQ, or worker processes.
- Implements idempotent client behavior where duplicate creates or retries are possible.

### Express API

- Public boundary for authentication (future), validation, and request/response contracts.
- Translates HTTP commands into application use cases without embedding domain rules in route handlers.
- Returns fast, durable acknowledgments for mutations; does not execute long-running job handlers inline.

### Scheduler Service

- Owns scheduling logic: interpreting delays, scheduled timestamps, and transitions from persisted state to queue-ready work.
- Coordinates between PostgreSQL (authoritative job record) and BullMQ (execution pipeline).
- Handles reconciliation scenarios: re-enqueueing stalled work, aligning DB status with queue reality, and supporting recovery policies.

### PostgreSQL

- Stores job definitions, lifecycle state, execution history, retry metadata, and cancellation records.
- Provides the audit trail and source of truth when queue state is ambiguous or after infrastructure failure.
- Supports operational queries: stuck jobs, failure rates, backlog by type, and time-range investigations.

### Redis

- Backing store for BullMQ queues, delayed job sets, and related ephemeral coordination data.
- Enables fast enqueue/dequeue and worker coordination at scale.
- Must be operated with persistence and failover expectations aligned to recovery requirements.

### BullMQ

- Manages queue semantics: delayed jobs, retries, worker consumption, stalled job detection, and concurrency controls.
- Decouples API latency from execution duration.
- Provides the execution pipeline workers attach to without custom Redis protocol handling in application code.

### Worker

- Long-running processes that consume jobs from BullMQ and invoke type-specific handlers.
- Report success or failure back through the application layer so PostgreSQL reflects true outcomes.
- Scale independently of API instances; failure of one worker does not stop the fleet.

**Data flow summary (conceptual):** Client → API → persist job → scheduler enqueues when appropriate → BullMQ/Redis holds executable work → worker executes → outcomes persisted → client queries status from API.

---

## 6. Folder Structure Philosophy

Folders exist to enforce **boundaries**, not to mirror frameworks. Each top-level area answers a different question:

- **Domain** — What are the rules of scheduling? What is a job? What state transitions are valid? Domain code has no knowledge of Express, SQL, or Redis.
- **Application** — What use cases does the system perform? Create job, cancel job, record completion. Application code orchestrates domain entities and depends on interfaces, not concrete infrastructure.
- **Infrastructure** — How do we talk to PostgreSQL, Redis, BullMQ, and the clock? Implementations of repositories and queue adapters live here.
- **Interfaces / Delivery** — How does the outside world invoke the system? HTTP controllers, DTO mapping, and middleware belong here; they delegate immediately to application services.
- **Workers** — How is work executed off the request path? Worker bootstrap, handler registration, and process-level concerns are isolated from the API entrypoint.
- **Shared / Config** — Cross-cutting configuration, logging interfaces, and types that are truly generic — kept small to avoid a junk drawer.

**Why not a flat `src` tree?** At scale, undifferentiated folders invite shortcuts: SQL in controllers, retry logic in routes, BullMQ calls in domain entities. Folder philosophy is a compile-time and review-time signal: if a change touches the wrong folder, the design is likely wrong.

**Why Repository Pattern here?** Job persistence is complex enough to warrant a stable interface. Tests swap in-memory or mocked repositories; production uses PostgreSQL. Domain and application layers never import a database driver.

**Why Dependency Injection?** Use cases receive interfaces (repositories, queue publishers, clocks). Construction happens at the application boundary (bootstrap modules). This keeps unit tests fast and makes cross-cutting replacements (fake clock for delay testing) straightforward.

Folders should be introduced **incrementally** as features arrive — not as an empty scaffold of every layer on day one.

---

## 7. Coding Standards

### TypeScript Strict Mode

- `strict` and related flags enabled project-wide; no implicit `any`, no unchecked null access without justification.
- Public APIs and exported functions use explicit types; avoid `unknown` leakage without narrowing.

### ESLint

- ESLint enforces consistent patterns, catches common bugs, and blocks anti-patterns (e.g., floating promises in async handlers).
- Lint runs in CI; warnings are treated as debt with a bias toward zero before merge.

### Prettier

- Formatting is automated and non-debatable in code review.
- No manual style arguments; `npm run format` is the source of truth.

### Small Functions

- Functions do one thing and fit on one screen where practical.
- Deep nesting is a smell; extract named helpers or application service methods.

### Single Responsibility

- A class or module should have one reason to change. Controllers change when HTTP contracts change; repositories change when storage changes — not both in one edit.

### Interface First Design

- Define repository and service interfaces before implementations.
- Application layer depends on interfaces; infrastructure implements them.
- Enables testing and future backend swaps without rewriting use cases.

### No Business Logic inside Controllers

- Controllers parse and validate HTTP input, invoke a use case, map results to HTTP responses.
- Scheduling rules, retry eligibility, and state transitions live in domain or application layers.
- Violations are rejected in code review.

Additional expectations:

- Errors are typed and mapped consistently at the HTTP boundary.
- Side effects (DB writes, queue publishes) occur inside use cases or domain services, not in middleware except for cross-cutting infra (logging, auth).
- Naming reflects domain language: `Job`, `Schedule`, `Attempt`, `Cancellation` — not framework jargon in core layers.

---

## 8. Git Strategy

### Branch naming

- `main` — stable integration branch; deployable or release-candidate per release policy.
- `feature/<short-description>` — new capability (e.g., `feature/create-job-api`).
- `fix/<short-description>` — bug fixes (e.g., `fix/stalled-job-reconciliation`).
- `chore/<short-description>` — tooling, deps, CI (e.g., `chore/eslint-flat-config`).
- `docs/<short-description>` — specification and runbook updates.

Avoid long-lived personal branches; rebase or merge frequently against `main` to reduce integration risk.

### Commit naming

Follow Conventional Commits for clarity and changelog automation:

```
<type>(<optional scope>): <short description>

[optional body]

[optional footer]
```

**Types:** `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`, `perf`.

**Scope examples:** `api`, `scheduler`, `worker`, `db`, `queue`.

### Example commits

```
feat(api): add create job endpoint with idempotency key support

fix(worker): mark job failed when handler throws non-retryable error

refactor(application): extract retry policy evaluation from use case

docs: document recovery behavior after Redis failover

chore(ci): add typecheck and lint to pull request pipeline

test(domain): cover invalid state transition from completed to scheduled
```

Commits should be atomic: one logical change per commit. Large features land as a series of reviewable commits or a single PR with a clear summary, not one monolithic "initial implementation" dump.

---

## 9. Development Principles

These principles govern how the team builds the scheduler — they are as important as the architecture.

1. **Never generate the whole project.** Bootstrap is intentionally minimal. Each increment adds one vertical slice or one layer with a clear purpose. Bulk scaffolding creates hidden debt and skipped design decisions.

2. **One feature at a time.** Complete create-job persistence before cancel-job UI polish. Finish worker execution path before advanced retry policies. Sequential depth beats parallel breadth for a distributed system.

3. **Understand before coding.** Read BullMQ delayed-job semantics, PostgreSQL transaction boundaries, and recovery behavior before implementing reconciliation. Schedule a short design note for anything that touches two persistence systems.

4. **Review every generated file.** AI-assisted or template-generated code is reviewed like human code: naming, boundaries, error handling, and testability. Generated code is not trusted by default.

5. **Always ask WHY.** Why is this state in PostgreSQL vs Redis? Why at-least-once here? Why is this idempotent? If the answer is unclear, stop and document the decision in the PR or spec amendment.

6. **Fail visibly.** Silent retries and swallowed errors are unacceptable in scheduling systems. Log, metric, and persist failure context.

7. **Test the boundaries.** Domain rules unit-tested without I/O; use cases tested with fakes; integration tests for API + DB + queue paths that matter for correctness.

8. **Operational readiness is a feature.** Health checks, migration strategy, and runbook stubs appear early — not after production incidents.

---

## 10. Milestones

Milestones are ordered for risk reduction: prove durability and execution before optimizing for millions of jobs. Dates are team-dependent; order is fixed.

### M0 — Foundation & Engineering Baseline

- Node.js + TypeScript + Express project scaffold.
- Docker Compose for PostgreSQL, Redis, API container.
- ESLint, Prettier, strict TypeScript, CI lint/typecheck.
- Health endpoint and environment configuration pattern.
- **Exit criteria:** Local stack runs; CI green; README documents how to start the project.

### M1 — Clean Architecture Skeleton

- Folder boundaries: domain, application, infrastructure, interfaces, workers (minimal content).
- Dependency injection bootstrap; interface definitions for core repositories (stubs).
- **Exit criteria:** Empty use case can be invoked from a test with mocked dependencies; no business logic in controllers.

### M2 — Job Domain Model & Persistence

- Domain entities and state machine for job lifecycle.
- PostgreSQL schema and repository implementation for create + read status.
- Migrations and local seed strategy.
- **Exit criteria:** Job persisted and queried via application use case; invalid transitions rejected in domain layer.

### M3 — Create Job API

- HTTP API for job creation with validation and idempotency key handling.
- Integration tests: API → use case → PostgreSQL.
- **Exit criteria:** Client can create a job and receive durable acknowledgment; duplicate idempotency key behavior documented and tested.

### M4 — Queue Integration & Delayed Execution

- BullMQ integration; scheduler service enqueues delayed and immediate jobs.
- Alignment policy: DB state and queue state on create (documented ordering).
- **Exit criteria:** Delayed job appears in queue at intended time in dev environment; status reflects scheduled state.

### M5 — Worker Execution Path

- Worker process consumes jobs and invokes placeholder handlers.
- Success and failure recorded in PostgreSQL; attempt count incremented.
- **Exit criteria:** End-to-end: create → delay → execute → completed/failed visible via API.

### M6 — Retry & Failure Semantics

- Configurable retry policies; backoff; non-retryable error classification.
- BullMQ retry configuration aligned with domain rules.
- **Exit criteria:** Failed retryable jobs retry; permanent failures terminal; history inspectable.

### M7 — Cancel Job & Status Tracking

- Cancel API and durable cancellation semantics.
- Rich status and history endpoints for operators and clients.
- **Exit criteria:** Cancel before run prevents execution; cancel during run behaves per documented policy; audit trail complete.

### M8 — Recovery & Reconciliation

- Stalled job detection; orphan reconciliation between DB and queue.
- Crash recovery scenarios tested (API down, worker down, Redis restart with persistence).
- **Exit criteria:** Documented recovery runbook; automated tests for primary failure scenarios.

### M9 — Scalability & Performance Hardening

- Load testing baseline; worker horizontal scaling; connection pooling tuning.
- Metrics (queue depth, lag, failure rate, scheduling delay).
- **Exit criteria:** SLO targets defined and measured in staging; bottleneck list with mitigation plan.

### M10 — Production Deployment

- Production Docker images; secrets management; database and Redis HA alignment.
- CI/CD pipeline; staged rollout; alerting on queue lag and error spikes.
- **Exit criteria:** Deployed to production environment with on-call runbook and rollback procedure.

---

## Document Control

| Version | Date | Author | Notes |
|---------|------|--------|-------|
| 0.1 | 2026-08-14 | Engineering | Initial project specification |

**Out of scope for this document:** API schema definitions, SQL DDL, queue configuration values, handler registry design, security model detail, and multi-region deployment — to be specified in follow-on design docs per milestone.
