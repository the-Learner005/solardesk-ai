# SolarDesk AI — Implementation Status

What is done, what is next, and known limitations.
The full plan is in [docs/roadmap.html](docs/roadmap.html).

Last updated: 2026-12-13

## Completed

### Phase 0: Foundation (merged to `main` in PR #1)
- Monorepo with npm workspaces; NestJS API in `apps/api`
- PostgreSQL 18 + pgvector running in Docker Compose, password from `.env`, port bound to localhost
- Prisma 7 with the PostgreSQL adapter; `prisma.config.ts`
- First tables: `organizations`, `customers` (see DATABASE_DESIGN.md)
- NestJS connected to the database: global `PrismaModule`, `PrismaService` with a startup connection check
- Environment validation at startup (`DATABASE_URL`)
- Project roadmap and project documentation

## In progress

### Phase 1: Login (branch `feature/auth`)
- [ ] `users` and `organization_members` tables
- [ ] Company sign-up (creates organization + owner membership in one transaction)
- [ ] Login with email and password (secure password hashing, JWT)
- [ ] Owner invites team members
- [ ] Roles per organization and backend permission checks (guards)
- [ ] GitHub Actions running lint and tests

## Pending

| Phase | Scope |
|---|---|
| 2 | Customers: CRUD, search, pagination, assignment, status; first React screens |
| 3 | Products and quotations (main milestone) |
| 4 | Follow-ups and reminders |
| 5 | WhatsApp |
| 6 | AI assistant |
| 7 | Dashboard and polish |

## Known limitations

- The API has no authentication yet; nothing should be deployed publicly before Phase 1.
- `AppController` still returns the NestJS starter "Hello World!".
- No global input validation (`ValidationPipe`), central error handling or rate limiting yet.
- Tests are the NestJS starter tests only; no database integration tests yet.
- `validateEnv` checks only `DATABASE_URL`.
- There is no `apps/api/.env.example`; the root `.env.example` contains both the Docker
  variables and `DATABASE_URL`.

## Important decisions

Recorded in ARCHITECTURE.md §6. Summary:
- Modular monolith, shared database with `organization_id` for tenant isolation.
- A user can belong to several organizations; the role lives on the membership.
- PostgreSQL is the source of truth; Redis/BullMQ only when a feature needs them.
- No online payment gateway; payments are recorded manually.
