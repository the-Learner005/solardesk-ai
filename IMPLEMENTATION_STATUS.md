# Solar Pilot — Implementation Status

What is done, what is next, and known limitations.
The full plan is in [docs/roadmap.html](docs/roadmap.html).

Last updated: 2026-12-14

## Completed

### Phase 0: Foundation (merged to `main` in PR #1)
- Monorepo with npm workspaces; NestJS API in `apps/api`
- PostgreSQL 18 + pgvector running in Docker Compose, password from `.env`, port bound to localhost
- Prisma 7 with the PostgreSQL adapter; `prisma.config.ts`
- First tables: `organizations`, `customers` (see DATABASE_DESIGN.md)
- NestJS connected to the database: global `PrismaModule`, `PrismaService` with a startup connection check
- Environment validation at startup
- Project roadmap and project documentation

### Phase 1: Login and companies (branch `feature/auth`)
Backend (`apps/api`):
- [x] `users` and `organization_members` tables (migration `add_users_and_members`)
- [x] Sign-up creates the user, the company and a SUPER_ADMIN membership in one transaction
- [x] Login with email and password (Argon2id hashes, signed JWT, 8 hours)
- [x] Change password; changing it signs out other devices (`token_version`)
- [x] A logged-in user can create another company (becomes its SUPER_ADMIN)
- [x] SUPER_ADMIN adds members (ADMIN, MEMBER, CLIENT) with a temporary password,
      or links an existing account without touching its password
- [x] Company access checked on every `/organizations/:orgId/...` request (membership + role)
- [x] Input validation (DTOs), rate limits per IP (sign-up 5 per minute, other auth routes 10)
- [x] Email verification: sign-up (and an added member's first login) emails a link
      (24 hours, needs the password) and a 6-digit code (15 minutes, max 5 wrong tries); the
      account is locked until one is used. New email at most once a minute
- [x] Sign-up asks for the company's city and address
- [x] Forgot / reset password: emailed one-time link (30 minutes); same answer whether or not
      the email exists; resetting signs out every device and also verifies the email
- [x] Email sending with Nodemailer over SMTP; Mailpit (fake inbox) in Docker for development
- [x] End-to-end tests against a real PostgreSQL test database, with a fake mailbox

Frontend (`apps/web`):
- [x] React + Vite + Tailwind + shadcn/ui, solar dark theme (see ARCHITECTURE.md)
- [x] Sign-up, login, change password (forced when an admin set a temporary password)
- [x] Verify-email (code) page, confirm-email (link) page, forgot-password page, reset-password page (mobile-first)
- [x] App frame: sidebar with company switcher on desktop; top bar + bottom tabs on phones
- [x] Dashboard (welcome, role, get-started cards) and Team page (list + add member)

Still open in Phase 1:
- [ ] GitHub Actions running lint and tests

## Pending

| Phase | Scope |
|---|---|
| 2 | Clients and projects |
| 3 | Products and quotations (main milestone) |
| 3b | Invoices and manual payments |
| 4 | Follow-ups and reminders |
| 5 | WhatsApp |
| 6 | AI assistant |
| 7 | Dashboard and polish |

## Known limitations

- **Login token in browser storage.** The token is kept in localStorage ("keep me signed in")
  or sessionStorage. A cross-site scripting bug could read it. Plan: move to an httpOnly
  cookie with CSRF protection before production.
- **Emails are sent in the background without retries.** If the mail server is down, the
  email is lost (the error is logged); the user can ask for a new code or link. Plan: a
  BullMQ job queue with retries (Phase 4).
- **Old auth tokens are never deleted.** Used and expired rows stay in `auth_tokens`. Plan: a
  daily cleanup job.
- **Production email is not set up.** Development uses Mailpit. Production needs AWS SES (or
  another SMTP provider) with SPF/DKIM for the sending domain.
- **Someone can sign up with another person's email.** The account stays locked, but the real
  owner then gets "already exists" at sign-up. They can take the account over with "forgot
  password" (the reset link proves the email); the stranger's company stays attached to it.
- **Members cannot be disabled or have their role changed yet** (no endpoints). The data
  model supports it (`status`, `role`).
- Permissions for ADMIN, MEMBER and CLIENT beyond logging in will be defined with clients and
  projects (Phase 2).
- **The rate limit is per IP address.** A bot using many IP addresses can get around it. Plan:
  add a CAPTCHA to sign-up if this happens.
- **Behind Nginx, set Express `trust proxy`** when deploying. Otherwise every visitor seems to
  have Nginx's IP address and shares one limit.
- The rate limiter keeps its counts in memory, so it is per server instance. With more than
  one API instance it must move to Redis.
- No CI yet.
- The web bundle is about 570 kB (one file); split it by page later.

## Important decisions

Recorded in ARCHITECTURE.md §6. Summary:
- Modular monolith, shared database with `organization_id` for tenant isolation.
- One login per person (email unique across the system); the same person can be a member of
  several companies, with a role per company. Each company sees only its own members.
- A company the user is not in answers "not found", not "forbidden", so IDs cannot be probed.
- PostgreSQL is the source of truth; Redis/BullMQ only when a feature needs them.
- No online payment gateway; payments are recorded manually.
