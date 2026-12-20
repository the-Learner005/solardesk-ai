# Solar Pilot — Database Design

Tables, relationships, tenant isolation, constraints and indexes.
Source of truth for the actual schema: [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma).
Rules: [PROJECT_RULES.md](PROJECT_RULES.md) §3, §5–§9, §18.

## 1. Conventions

| Convention | How |
|---|---|
| Primary keys | `id UUID`, generated as UUIDv7 (`@default(uuid(7)) @db.Uuid`) |
| Naming | camelCase in Prisma, snake_case in PostgreSQL (`@map` / `@@map`); table names are plural |
| Timestamps | `created_at` and `updated_at` on every table, `TIMESTAMPTZ(3)`, stored in UTC |
| Tenant column | `organization_id UUID NOT NULL` on every organization-owned table |
| Money | `Decimal` / PostgreSQL `numeric` only, never float |
| Deletes | Explicit `onDelete` on every relation; default to `Restrict` |
| Soft delete | Only where a real business need exists; none so far |
| Schema changes | Prisma migrations only (`prisma migrate dev` locally, `prisma migrate deploy` in production); never `db push` in production |

## 2. Tenant isolation

- One database, one schema, shared tables. Each organization's rows are separated by `organization_id`.
- Every query on a tenant-owned table filters by `organization_id`, taken from the verified
  membership of the logged-in user, never directly from the request body.
- **Same-organization relations.** When a tenant-owned table points to another tenant-owned table
  (for example a quotation pointing to a customer), both rows must belong to the same organization.
  Enforce this in the database with a composite unique key on the parent, `(id, organization_id)`,
  and a composite foreign key on the child, `(customer_id, organization_id)`. Introduce this
  with the first such relation (Quotations, Phase 3).
- Row-Level Security (RLS) is **not** enabled. It may be added later as an extra layer once its
  interaction with Prisma and connection pooling is worked out.

## 3. Current tables (built)

Migration: `20261207131951_init_organizations_customers`.

```
organizations 1 ──── * customers
```

### organizations
The tenant: a solar company using Solar Pilot.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | text | required |
| address, city | text | Asked at sign-up and when adding a company; nullable only for companies created before that |
| phone, email | text | optional |
| created_at, updated_at | timestamptz(3) | |

### customers
A person or business the organization sells to. Tenant-owned.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| organization_id | UUID | FK → organizations.id, `ON DELETE RESTRICT` |
| name | text | required |
| phone, email, address, city | text | optional |
| created_at, updated_at | timestamptz(3) | |

Indexes, each matching a known query:

| Index | Query it supports |
|---|---|
| `(organization_id, created_at DESC)` | Default customer list: newest first, within one organization |
| `(organization_id, phone)` | Find a customer by phone within one organization (incoming WhatsApp) |

No unique constraint on phone or email yet. Whether duplicates are allowed within one
organization is an open question (section 5).

### users (Phase 1)
Migration: `add_users_and_members`. A person who can log in. **Not** tenant-owned: one account
per email across the system, and the same person can be a member of several organizations.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | text | required |
| email | text | UNIQUE; CHECK `email = lower(email)` (hand-written in the migration) |
| password_hash | text | Argon2id hash; never returned by the API |
| must_change_password | boolean | true when an admin set a temporary password |
| token_version | int | +1 on every password change; tokens carrying an older value are rejected |
| email_verified_at | timestamptz(3), nullable | Set by the sign-up code, a confirm link (with the password) or a reset link. Null = locked: login only sends a new email. Existing users were set to `created_at` by the migration |
| created_at, updated_at | timestamptz(3) | |

### auth_tokens (Phase 1)
Migration: `add_email_verification_and_password_reset`. Short-lived secrets sent by email.
Not tenant-owned (belongs to a user).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK → users.id, `ON DELETE CASCADE` (tokens are useless without their user) |
| purpose | enum `auth_token_purpose` | `VERIFY_EMAIL` (6-digit code), `VERIFY_EMAIL_LINK` (link secret, sent in the same email), `RESET_PASSWORD` (link secret) |
| token_hash | text | HMAC-SHA256 of the secret, keyed with the server secret. The plain code/link is never stored |
| attempts | int | Wrong guesses; CHECK `attempts >= 0`; a code stops working after 5 |
| expires_at | timestamptz(3) | 15 minutes for codes, 24 hours for confirm links, 30 minutes for reset links |
| used_at | timestamptz(3), nullable | Set when used, or when a newer token of the same kind replaces it. Older confirm links stay valid until the email is confirmed |
| created_at | timestamptz(3) | Also used for the 1-per-minute resend limit |

| Index | Why |
|---|---|
| `(user_id, purpose, created_at DESC)` | "Newest code of this kind for this user" (verify, resend limit) |
| `(token_hash)` | Opening a confirm or reset link finds the token by its hash |

Rules:
- Why a keyed hash: a 6-digit code has only 1,000,000 values, so a plain SHA-256 could be
  reversed by trying them all. Without the server secret, a database copy reveals nothing.
- Single use is enforced with `UPDATE ... WHERE used_at IS NULL` and checking the row count,
  so two requests at the same moment cannot both use one token.
- Attempts are counted with one atomic `UPDATE ... WHERE attempts < 5` before the code is
  compared, so parallel guesses cannot get more than 5 tries.
- Issuing a token locks the user row (`SELECT ... FOR UPDATE`), so the resend limit cannot be
  bypassed by parallel requests.

### organization_members (Phase 1)
Links a user to an organization with the user's role **in that organization**.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| organization_id | UUID | FK → organizations.id, `ON DELETE RESTRICT` |
| user_id | UUID | FK → users.id, `ON DELETE RESTRICT` |
| role | enum `member_role` | `SUPER_ADMIN`, `ADMIN`, `MEMBER`, `CLIENT` |
| status | enum `member_status` | `ACTIVE` (default), `DISABLED` |
| created_at, updated_at | timestamptz(3) | |

| Constraint / index | Why |
|---|---|
| UNIQUE `(organization_id, user_id)` | A user is a member of an organization only once; also serves "members of this organization" |
| UNIQUE `(id, organization_id)` | Lets future tables reference a member *of the same organization* with a composite foreign key |
| INDEX `(user_id)` | At login: "which organizations is this user in?" |

Rules:
- `SUPER_ADMIN` comes only from creating the organization (sign-up or `POST /organizations`);
  it cannot be given through "add member".
- Members are disabled, not deleted, so history keeps who did what.
- An organization sees only its own memberships and the member's name and email, nothing about
  the person's other organizations.

## 4. Planned tables

Designs are confirmed in this file before each phase is implemented. The full proposal for
later phases is in [docs/database-design.pdf](docs/database-design.pdf) (v1; its role names
predate the Phase 1 decision above).

### Later phases
- Customers (Phase 2): assigned salesperson, status (new, quoted, won, lost) → index `(organization_id, status)`.
- Products, quotations, quotation items (Phase 3): quotation items store snapshots of description,
  quantity, unit price, tax and totals; totals calculated on the server; quotation numbers
  generated without race conditions.
- Follow-ups and activity timeline (Phase 4).
- Invoices and manual payments (Phase 3b): partial payments, payment history, idempotency keys
  (PROJECT_RULES §7, §10). No payment gateway.
- Audit log (PROJECT_RULES §15).

## 5. Open questions

- Can two customers in the same organization share a phone number or email?
- What happens to an organization's data when the organization closes its account
  (`Restrict` today: an organization with customers cannot be deleted)?
