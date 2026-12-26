# Solar Pilot — Implementation Status

What is done, what is next, and known limitations.
The full plan is in [docs/roadmap.html](docs/roadmap.html).

Last updated: 2026-12-21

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
- [x] One company per sign-up, with one SUPER_ADMIN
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

### Phases 2 and 3: Clients, projects, products and quotations (branch `feature/clients`)
Backend (`apps/api`, migration `add_projects_products_quotations`):
- [x] Clients: list with search (name, city, phone) and pages, add, edit, notes. A phone number
      already used by another client gives a warning (`SAME_PHONE`); the user can save anyway
- [x] Projects per client: system size (kW), installation address, status NEW / QUOTED / WON / LOST
- [x] Products: code (unique per company), name, category, unit, price; hidden instead of deleted.
      Only SUPER_ADMIN and ADMIN can add or change products and prices
- [x] Quotations: numbered Q-0001, Q-0002 … per company; items copied from products (snapshot);
      discount and tax; totals calculated on the server; database checks on every amount
- [x] Quotation flow: DRAFT → SENT → ACCEPTED / REJECTED (with undo). Only drafts can be
      edited or deleted; "Make a copy" starts a new draft. Sending and accepting move the
      project to QUOTED and WON
- [x] Two people editing the same record: the second save gets "changed by someone else"
      (`version` column, 409 `EDIT_CONFLICT`)
- [x] Company details and quotation terms (SUPER_ADMIN), printed on every quotation
- [x] Business settings in `src/config/business.config.ts` (page size, country code, number limits)
- [x] End-to-end tests for all of the above (`test/sales.e2e-spec.ts`), unit tests for totals and phones

Frontend (`apps/web`):
- [x] Clients, client, projects, project, products, quotations, quotation (view, print / PDF),
      new quotation in 3 steps, edit quotation, company settings. Cards on phones, tables on desktop
- [x] All text in language files (`src/i18n/en.ts`); a new language is one new file.
      Right-to-left languages are supported
- [x] Display decisions in `src/config/app-config.ts`: which features show, phone tabs,
      quotation number format and validity, number limits
- [x] Number fields accept only numbers (also Urdu/Arabic digits), keep the cursor in place,
      and allow deleting from either side

Quotation design, PDF and email (migrations `add_quotation_design`, `add_quotation_valid_days`):
- [x] Settings page (SUPER_ADMIN): company details (second phone, website, branch office),
      logo, cover picture, stamp/signature, theme (6 themes) with own colours, cover page on/off,
      quotation numbering (prefix, digits, next number, which can only go up) and validity in days
- [x] Pictures are kept on the server disk (`apps/api/storage`, setting `STORAGE_DIR`) behind a
      small `FileStorage` class, so moving to AWS S3 later is one new class. PNG, JPEG or WebP,
      checked by their first bytes, at most 2 MB; the browser makes them smaller before upload
- [x] Quotation PDF made on the server with Puppeteer (headless Chrome): cover page, logo and
      company details on every page, item table with description and memo, totals, signatures
      with the stamp, terms, a "Draft" mark on drafts. Download, Share (phones) and Print
- [x] "Email to client": the PDF is attached, sent from the company name, replies go to the
      company email. A draft is marked sent first
- [x] Products have a description; quotation lines have a memo
- [x] Unsaved changes: leaving a page with unsaved changes shows a small black bar at the top
      (Discard / Save); closing the tab shows the browser's own question
- [x] Breadcrumbs on every page (a back link on phones); every form has Cancel or Discard and Save
- [x] Tests: `test/quotation-design.e2e-spec.ts` (design, numbering, pictures, PDF, email, roles
      and tenancy) and `quotation-html.spec.ts`

### Deployment (branch `feature/deploy`)
- [x] Docker images for the API (with Chrome and fonts for PDFs) and the web app (Caddy)
- [x] `deploy/docker-compose.staging.yml`: PostgreSQL, migrations, API, Caddy with automatic
      HTTPS, Mailpit until real email. Guide in `deploy/README.md`
- [x] Tested locally end to end: sign-up, email, upload, quotation, PDF, email with attachment
- [ ] Staging server on AWS EC2 (Mumbai)

## Pending

| Phase | Scope |
|---|---|
| 3 (rest) | Default discount / staff discount limit and offers (waiting for a decision) |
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
- **CLIENT logins see only the dashboard.** A client portal (their own quotations) comes later.
- **API error messages are in English.** The web app translates known error codes and general
  errors; the remaining server messages are not translated yet.
- **No audit log yet.** Quotations record who created and last changed them, nothing more.
- **Quotation emails have no retry.** If the mail server is down, the user sees an error and
  can send again (the quotation is already marked sent).
- **The PDF has no page numbers.**
- **Uploaded pictures live on the API server's disk.** They must be backed up with the
  database, and with more than one API server they must move to S3.
- **The rate limit is per IP address.** A bot using many IP addresses can get around it. Plan:
  add a CAPTCHA to sign-up if this happens.
- **Behind a proxy, set `TRUST_PROXY`** (done in `deploy/docker-compose.staging.yml`).
  Otherwise every visitor seems to have the proxy's IP address and shares one limit.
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
