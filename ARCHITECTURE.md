# SolarDesk AI — Architecture

How the application is built, what each part is responsible for, and why.
Rules that every change must follow are in [PROJECT_RULES.md](PROJECT_RULES.md).
Database details are in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).
Progress is tracked in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

Each section marks what is **built** and what is **planned**.

## 1. Overview

SolarDesk AI is a multi-tenant SaaS application for solar companies: customers, products,
quotations, follow-ups, WhatsApp, an AI assistant and a dashboard.

It is a **modular monolith**: one NestJS backend, split into modules by business area,
with one PostgreSQL database. There are no microservices.

```
Browser (React)  ──REST + auth token──►  NestJS API  ──Prisma──►  PostgreSQL (+ pgvector)
   planned                                 built                     built (Docker locally)
```

## 2. Repository layout

npm workspaces monorepo (`"workspaces": ["apps/*"]` in the root `package.json`).

```
solardesk-ai/
├── apps/
│   └── api/                  NestJS backend (built)
│       ├── prisma/
│       │   ├── schema.prisma     database models
│       │   └── migrations/       SQL migrations, committed to Git
│       ├── prisma.config.ts      Prisma CLI settings (schema, migrations, DATABASE_URL)
│       ├── src/
│       │   ├── main.ts           starts the HTTP server
│       │   ├── app.module.ts     root module
│       │   ├── config/           environment validation
│       │   ├── prisma/           PrismaModule + PrismaService (database access)
│       │   └── generated/prisma/ generated Prisma client (gitignored, from `prisma generate`)
│       └── test/                 end-to-end tests
├── docs/roadmap.html         project roadmap
├── docker-compose.yml        local PostgreSQL
└── *.md                      project documentation
```

Planned: `apps/web` for the React frontend.

## 3. Technology

| Area | Choice | Status |
|---|---|---|
| Runtime | Node.js 26 (`.nvmrc`), ES modules (`"type": "module"`) | built |
| Backend | NestJS 12 + TypeScript | built |
| Database | PostgreSQL 18 with pgvector (`pgvector/pgvector` image) | built |
| ORM | Prisma 7 with the `@prisma/adapter-pg` driver adapter | built |
| Config | `@nestjs/config`, validated at startup | built |
| Tests | Vitest + Supertest | scaffold only |
| Lint / format | oxlint, Prettier | built |
| Frontend | React + TypeScript | planned |
| Auth | Password hashing + JWT, membership-based RBAC | planned (Phase 1) |
| CI | GitHub Actions | planned (Phase 1) |
| Queues / cache | Redis + BullMQ, only when needed | planned (Phase 4 at the earliest) |
| AI | LLM APIs + pgvector | planned (Phase 6) |

## 4. Backend modules

### Built

| Module | Responsibility |
|---|---|
| `AppModule` | Root module. Loads `ConfigModule` (global, validated) and `PrismaModule`. |
| `ConfigModule` | Reads environment variables. `validateEnv` stops startup if `DATABASE_URL` is missing. |
| `PrismaModule` | `@Global()` module exporting `PrismaService`, so any service can inject it. |
| `PrismaService` | Extends `PrismaClient`. Builds the `PrismaPg` adapter from `DATABASE_URL`, runs `SELECT 1` on startup (fail fast), disconnects on shutdown. |

`AppController`/`AppService` are the NestJS starter "Hello World" and will be replaced.

### Planned (one module per business area)

| Module | Phase | Responsibility |
|---|---|---|
| Auth | 1 | Sign-up, login, password hashing, tokens |
| Organizations / Members | 1 | Organizations, membership, roles, invitations |
| Customers | 2 | Customer CRUD, search, assignment, status |
| Products | 3 | Products and prices |
| Quotations | 3 | Quotes with item snapshots, server-side totals, PDF |
| Follow-ups | 4 | Reminders and activity timeline |
| WhatsApp | 5 | Incoming messages, sending quotations |
| AI Assistant | 6 | Natural-language questions over business data |
| Dashboard | 7 | Reports and statistics |

Each module keeps controllers thin; business logic lives in services; database access goes
through the injected `PrismaService`.

## 5. Request flow (planned, from Phase 1)

```
Request + token
  → Auth guard: who is the user? (authentication)
  → Membership check: is the user a member of this organization, and with which role? (authorization)
  → Controller: validate input with DTOs
  → Service: business logic; every query scoped by organizationId
  → PrismaService → PostgreSQL
```

The organization a request acts on is never trusted from the client alone: it is checked
against the user's memberships on the server (PROJECT_RULES §3, §4).

## 6. Key technical decisions

| Decision | Reason |
|---|---|
| Modular monolith | One deployable app is simplest to build and run; modules keep areas separate so parts can be split later if ever needed. |
| Shared database, `organizationId` on every tenant-owned row | Simplest multi-tenant model; isolation enforced in queries and constraints. Details in DATABASE_DESIGN.md. |
| Users belong to organizations through a membership table | A user can be in several organizations with a different role in each (PROJECT_RULES §3). |
| PostgreSQL in Docker for local development | Same version for everyone, one command to start, no local install. |
| pgvector image from the start | The AI assistant will need vector search; keeping vectors in PostgreSQL avoids a second database. |
| Prisma 7 with `adapter-pg` | Current Prisma; type-safe queries; migrations tracked in Git. |
| `prisma.config.ts` loads `apps/api/.env` only if it exists | Local development uses the file; CI and production use real environment variables. |
| Generated Prisma client in `src/generated/prisma`, gitignored | Always rebuilt from the schema with `prisma generate`; avoids stale committed code. |
| Startup `SELECT 1` and env validation | A wrong password or stopped database fails at startup, not on the first real request. |
| UUIDv7 primary keys | Safe to expose in URLs (not guessable sequential numbers) and time-ordered, so indexes stay efficient. |

## 7. Local development

```
docker compose up -d                 # from the root: start PostgreSQL
cd apps/api
npx prisma migrate dev               # apply migrations
npx prisma generate                  # build the Prisma client
npm run start:dev                    # start the API (logs "Connected to PostgreSQL")
```

Environment: root `.env` (Docker: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`) and
`apps/api/.env` (`DATABASE_URL`). Neither is committed; see `.env.example`.
