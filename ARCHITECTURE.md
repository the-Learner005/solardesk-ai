# Solar Pilot — Architecture

How the application is built, what each part is responsible for, and why.
Rules that every change must follow are in [PROJECT_RULES.md](PROJECT_RULES.md).
Database details are in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).
Progress is tracked in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

Each section marks what is **built** and what is **planned**.

## 1. Overview

Solar Pilot is a multi-tenant SaaS application for solar companies: customers, products,
quotations, follow-ups, WhatsApp, an AI assistant and a dashboard.

It is a **modular monolith**: one NestJS backend, split into modules by business area,
with one PostgreSQL database. There are no microservices.

```
Browser (React)  ──REST + Bearer token──►  NestJS API  ──Prisma──►  PostgreSQL (+ pgvector)
   built                                     built                     built (Docker locally)
```

## 2. Repository layout

npm workspaces monorepo (`"workspaces": ["apps/*"]` in the root `package.json`).

```
solardesk-ai/
├── apps/
│   ├── api/                      NestJS backend
│   │   ├── prisma/               schema.prisma + migrations (committed)
│   │   ├── prisma.config.ts      Prisma CLI settings
│   │   ├── src/
│   │   │   ├── main.ts           starts the HTTP server
│   │   │   ├── app.module.ts     root module, global guards and validation
│   │   │   ├── auth/             sign-up, login, tokens, passwords, guards, decorators
│   │   │   ├── organizations/    companies, members, OrganizationAccessGuard
│   │   │   ├── health/           GET /health
│   │   │   ├── common/           small shared helpers
│   │   │   ├── config/           environment validation
│   │   │   ├── prisma/           PrismaModule + PrismaService
│   │   │   └── generated/prisma/ generated Prisma client (gitignored)
│   │   └── test/                 end-to-end tests (real PostgreSQL test database)
│   └── web/                      React frontend
│       └── src/
│           ├── main.tsx, App.tsx routes and providers
│           ├── components/ui/    shadcn/ui components (our own copies)
│           ├── components/       app frame, sidebar, logo, dialogs
│           ├── pages/            one file per screen
│           └── lib/              API client, auth state, helpers
├── docs/                         roadmap and design documents
├── docker-compose.yml            local PostgreSQL
└── *.md                          project documentation
```

## 3. Technology

| Area | Choice | Status |
|---|---|---|
| Runtime | Node.js 26 (`.nvmrc`), ES modules | built |
| Backend | NestJS 12 + TypeScript | built |
| Database | PostgreSQL 18 with pgvector (`pgvector/pgvector` image) | built |
| ORM | Prisma 7 with the `@prisma/adapter-pg` driver adapter | built |
| Config | `@nestjs/config`, validated at startup | built |
| Auth | Argon2id password hashes, JWT (HS256, 8 h), membership-based roles | built |
| Validation | `class-validator` DTOs, global `ValidationPipe` (unknown fields rejected) | built |
| Rate limiting | `@nestjs/throttler`: 100/min per IP, 10/min on password routes | built |
| Tests | Vitest + Supertest; e2e against a separate `_test` database | built |
| Lint / format | oxlint, Prettier | built |
| Frontend | React 19 + Vite + TypeScript, React Router | built |
| UI | Tailwind CSS 4 + shadcn/ui (Radix), Inter + Space Grotesk, solar dark theme | built |
| CI | GitHub Actions | planned (Phase 1) |
| Queues / cache | Redis + BullMQ, only when needed | planned (Phase 4 at the earliest) |
| AI | LLM APIs + pgvector | planned (Phase 6) |

## 4. Backend modules

### Built

| Module | Responsibility |
|---|---|
| `AppModule` | Root. Loads config, throttling, Prisma, Auth, Organizations. Registers the global guards (rate limit, then login check) and the global `ValidationPipe`. |
| `PrismaModule` | `@Global()` module exporting `PrismaService` (connects on startup with `SELECT 1`). |
| `AuthModule` | `POST /auth/signup`, `/verify-email`, `/verify-email-link`, `/resend-code`, `/login`, `/forgot-password`, `/reset-password`, `/change-password`; `GET /auth/me`. `PasswordService` (Argon2id), `AuthTokensService` (emailed codes, confirm links and reset links, stored as HMAC hashes), JWT setup. |
| `MailModule` | `@Global()`; `MailService` sends email over SMTP with Nodemailer. Development: Mailpit (http://localhost:8025). Auth emails are sent in the background so response times do not reveal which emails have accounts. |
| `JwtAuthGuard` (global) | Every route needs a valid token unless marked `@Public()`. Checks the token's `tv` against `users.token_version`. |
| `OrganizationsModule` | `GET /organizations/:orgId`, `GET`/`POST /organizations/:orgId/members`. |
| `OrganizationAccessGuard` | On every `:orgId` route: the user must have an ACTIVE membership there and a role allowed by `@Roles()`. Puts the membership on the request. |
| `HealthController` | `GET /health`, public. |
| `CustomersModule` | `/organizations/:orgId/customers`: list (search, pages), get, add, edit. Same-phone warning. All staff (not CLIENT). |
| `ProjectsModule` | `/organizations/:orgId/projects`: list (by status or client), get, add, edit with status. |
| `ProductsModule` | `/organizations/:orgId/products`: list (hidden ones on request), get; add and edit for SUPER_ADMIN and ADMIN. |
| `QuotationsModule` | `/organizations/:orgId/quotations`: list, get, add, edit (drafts), `PUT :id/status`, `POST :id/copy`, delete (drafts). Totals in `totals.ts`. |
| `OrganizationsModule` (added) | `PUT /organizations/:orgId`: company details and quotation terms (SUPER_ADMIN). `PUT :orgId/quotation-design` (theme, colours, cover page, numbering, validity), `GET :orgId/quotation-themes`, and `GET`/`PUT`/`DELETE :orgId/images/:kind` for the logo, cover picture and stamp (viewing: any member; changing: SUPER_ADMIN). |
| `StorageModule` | `@Global()`; `FileStorage` (put, get, delete by key), today `LocalDiskStorage` in `STORAGE_DIR`. Like a Laravel disk: S3 later is one new class. |
| Quotation PDF (in `QuotationsModule`) | `GET quotations/:id/pdf`, `POST quotations/:id/email` (10 a minute), `GET quotation-design/preview`. `quotation-html.ts` builds the page, `PdfRendererService` turns it into A4 with Puppeteer (one Chrome kept open, JavaScript off, no outside requests), `quotation-email.ts` builds the email with the PDF attached. Words in `pdf/text/en.ts`. |

Shared helpers in `src/common/`: `roles.ts` (STAFF, MANAGERS), `phone.ts` (phone numbers in one
format), `pagination.ts` (search and pages), `edit-conflict.ts` (409 when a record changed).
Business numbers live in `src/config/business.config.ts`.

### Planned (one module per business area)

| Module | Phase | Responsibility |
|---|---|---|
| Invoices / Payments | 3b | Invoices from quotations, manual payment recording |
| Follow-ups | 4 | Reminders and activity timeline |
| WhatsApp | 5 | Incoming messages, sending quotations |
| AI Assistant | 6 | Natural-language questions over business data |
| Dashboard | 7 | Reports and statistics |

Controllers stay thin; business logic lives in services; database access goes through the
injected `PrismaService`.

## 5. Request flow (built)

```
Request + "Authorization: Bearer <token>"
  → ThrottlerGuard: too many requests from this IP? → 429
  → JwtAuthGuard: valid token, user exists, token_version matches? else 401
  → OrganizationAccessGuard (routes with :orgId): ACTIVE member? else 404; role allowed? else 403
  → ValidationPipe: body matches the DTO? else 400
  → Controller → Service (queries scoped by organizationId) → PrismaService → PostgreSQL
```

The organization a request acts on always comes from the verified membership, never from the
request alone (PROJECT_RULES §3, §4).

## 6. Frontend (built)

- **Routing:** `/login`, `/signup`, `/verify-email`, `/forgot-password` (only when logged out);
  `/team`, `/change-password` (only when logged in); `/confirm-email`, `/reset-password` (always; opened from emails). `/` is the
  dashboard; visitors are sent to `/login`, which is the first screen of the app. A user with a temporary password is sent to `/change-password` first.
- **Auth state:** `AuthProvider` loads `/auth/me` on start, keeps the user, their companies and
  the active company (saved in localStorage). Any 401 logs the user out.
- **API calls:** `lib/api.ts` calls `/api/...`; in development Vite forwards `/api` to the API on
  port 3000, so the browser sees one origin and no CORS setup is needed.
- **Layout:** sidebar with company switcher and user menu on desktop; on phones a top bar
  (menu opens the sidebar as a sheet) and a bottom tab bar.
- **Theme:** daylight pages (readable on a phone outdoors) with a deep navy sidebar `#0d1a2b`;
  amber `#ffb42e` for actions, solar-panel blue `#1a5f96` for links. Root font size 15px. Colours
  live as CSS variables in `src/index.css`; use the tokens, not hex values, in components.
- **Solar scene:** `SolarScene` shows a flight over a solar farm, drawn live with WebGL (no image
  files or packages). `lib/daylight.ts` holds the light for each hour, `lib/solar-field.ts` runs the
  animation and `lib/solar-field-shader.ts` draws each pixel. On the sign-in screens
  `DayStory` plays a working day by itself, with a pause button; the dashboard uses the real time. It lowers its resolution on slow devices, pauses off
  screen, and stands still when the user's device asks for reduced motion.
- **Language files:** every word on screen comes from `src/i18n/en.ts` through `t('section.key')`
  (keys are type-checked). A new language is one new file added to `LANGUAGES` in
  `src/i18n/index.ts`; the language menu appears when there is more than one. The page direction
  (left-to-right or right-to-left) follows the language. No translation package is used.
- **Config file:** `src/config/app-config.ts` holds display decisions: features on or off,
  phone tabs, picture sizes, password and code lengths, number limits. Quotation number format
  and validity are now company settings in the database.
- **Number fields:** `NumberField` lets through only digits and one decimal point (Urdu/Arabic
  digits are converted), keeps the cursor where it was, and is always left-to-right.
- **Money:** the server calculates and stores totals (Decimal). The web shows a live preview using
  whole paisa (BigInt), so no rounding errors.
- **Router:** a data router (`createBrowserRouter`), needed for `useBlocker`.
- **Unsaved changes:** `LeaveGuard` in the app frame. A form calls
  `useUnsavedChanges(dirty, save)`; leaving with changes shows a black bar at the top
  (Discard / Save, Escape stays). After a save, the form calls `allowLeave()` before moving on.
- **Breadcrumbs:** `PageHeader crumbs={...}` shows the trail on wide screens and a back link to
  the parent page on phones. `FormActions` keeps Cancel/Discard and Save in the same places.
- **PDF and printing:** the quotation PDF comes from the API (`lib/pdf.ts`): Download, Share on
  phones that support sharing files, and Print (opens the PDF in a new tab).
- **Pictures:** `lib/images.ts` makes pictures smaller before upload and shows protected pictures
  through an authorised fetch.
- **Product name:** `lib/brand.ts` (web) and `auth-emails.ts` (emails). The database, Docker
  project and repository still use the old technical name `solardesk`.

## 7. Key technical decisions

| Decision | Reason |
|---|---|
| Modular monolith | One deployable app is simplest to build and run; modules keep areas separate. |
| Shared database, `organizationId` on every tenant-owned row | Simplest multi-tenant model; isolation enforced in queries and constraints. |
| One account per email; membership table with a role per company | A person (e.g. an owner of two companies) has one login and one password; each company controls only the membership. |
| An existing account added to another company keeps its own name and password | One company must never be able to change another company's user. |
| "Not found" for companies the user is not in | IDs of other companies cannot be discovered. |
| `token_version` in the token | Changing the password invalidates every older token, without a token blacklist. |
| Same login error for unknown email and wrong password (and the same timing) | Attackers cannot find out which emails have accounts. |
| PostgreSQL in Docker for local development | Same version for everyone, one command to start. |
| pgvector image from the start | The AI assistant will need vector search in the same database. |
| Prisma 7 with `adapter-pg` | Type-safe queries; migrations tracked in Git. |
| Generated Prisma client gitignored | Always rebuilt from the schema with `prisma generate`. |
| e2e tests on `<db>_test`, created and migrated automatically | Real database behaviour (constraints, transactions) without touching dev data. |
| shadcn/ui instead of a full admin template | Components are copied into the project, so we own and restyle them; no demo pages to remove. |
| UUIDv7 primary keys | Not guessable, and time-ordered so indexes stay efficient. |
| Composite foreign keys `(id, organization_id)` | The database itself refuses a link to another company's client, project or product. |
| Quotation items and client details copied onto the quotation | A sent quotation never changes when a product price or client address changes later. |
| Quotation numbers from one atomic `UPDATE ... + 1` on the company row | Two quotations saved at the same moment never get the same number. |
| `version` column and 409 `EDIT_CONFLICT` | Two people editing one record: the second does not silently overwrite the first. |
| Own small translation helper instead of a package | Few needs (text, plurals, one styled part); no new dependency. |
| Quotation PDF made on the server with Puppeteer | The same PDF on every phone and computer, and the server can attach it to emails. |
| Quotation number stored as text (`reference`) when created | Changing the number format later does not rename quotations already sent. |
| Pictures stored by key behind `FileStorage` | Server disk now, AWS S3 later without changing the rest of the code. |

## 8. Local development

```
docker compose up -d                 # from the root: start PostgreSQL and Mailpit (emails: http://localhost:8025)
cd apps/api && npx prisma migrate dev && npx prisma generate
npm run dev:api                      # from the root: API on http://localhost:3000
npm run dev:web                      # from the root: web app on http://localhost:5173
```

Tests (from `apps/api`): `npm test` (unit), `npm run test:e2e` (end-to-end).

Environment: root `.env` (Docker) and `apps/api/.env` (`DATABASE_URL`, `JWT_SECRET`, optional
`SMTP_*`, `MAIL_FROM_NAME`, `MAIL_FROM_ADDRESS`, `WEB_APP_URL`; the email defaults match Mailpit).
Neither is committed; see `.env.example` and `apps/api/.env.example`.
