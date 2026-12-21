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
| address, city | text | Asked at sign-up; nullable only for companies created before that |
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

Added in Phase 2: `notes` (text), `version` (int, for edit conflicts), `created_by_id`
(optional; composite FK `(created_by_id, organization_id)` → organization_members), and UNIQUE
`(id, organization_id)` so other tables can point to a client *of the same company*.

No unique constraint on phone or email, by decision: two clients may share a phone (for example
a husband and wife). The API warns (`SAME_PHONE`) and saves only when the user confirms. Phones
are stored in one format (`+923001234567`) so the check and the search work.

Organizations also gained `quotation_terms` (text printed on quotations) and
`last_quotation_number` (int, the counter for quotation numbers).

Migrations `add_quotation_design` and `add_quotation_valid_days` added the quotation settings:

| Column | Type | Notes |
|---|---|---|
| phone2, website, branch_address | text | optional, printed on the PDF |
| quotation_prefix | text, default `Q-` | CHECK length ≤ 10 |
| quotation_digits | int, default 4 | CHECK 1–9 (QO- and 6 gives QO-002640) |
| quotation_valid_days | int, default 7 | CHECK 1–365; a new quotation is valid this many days |
| quotation_theme | text, default `solar-green` | one of the themes in `src/config/quotation-themes.ts` |
| theme_primary, theme_secondary | text, nullable | own colours; CHECK `^#[0-9a-f]{6}$`; null = the theme's |
| show_cover_page | boolean, default true | |
| logo_key, cover_image_key, stamp_key | text, nullable | where the picture is in file storage (not a URL) |

### projects (Phase 2)
Migration: `add_projects_products_quotations`. One installation for one client.

| Column | Type | Notes |
|---|---|---|
| id, organization_id | UUID | |
| customer_id | UUID | required; composite FK `(customer_id, organization_id)` → customers |
| name | text | required |
| system_size_kw | decimal(8,2), nullable | CHECK `> 0` |
| address | text | where it is installed; null = the client's address |
| notes | text | optional |
| status | enum `project_status` | `NEW`, `QUOTED`, `WON`, `LOST` |
| version | int | |
| created_by_id | UUID | required; composite FK → organization_members |
| created_at, updated_at | timestamptz(3) | |

### products (Phase 3)
The company's price list.

| Column | Type | Notes |
|---|---|---|
| id, organization_id | UUID | |
| code | text | UNIQUE `(organization_id, code)`; CHECK uppercase |
| name | text | required |
| category | enum `product_category` | `PANEL`, `INVERTER`, `BATTERY`, `STRUCTURE`, `ACCESSORY`, `SERVICE`, `OTHER` |
| unit | enum `product_unit` | `PIECE`, `SET`, `JOB`, `METER`, `FOOT`, `WATT`, `KILOWATT` |
| unit_price | decimal(14,2) | CHECK `>= 0` |
| description | text, nullable | longer text (warranty, model); copied into new quotation lines |
| active | boolean | Hidden instead of deleted, because old quotations point to it |
| version | int | |
| created_at, updated_at | timestamptz(3) | |

### quotations (Phase 3)

| Column | Type | Notes |
|---|---|---|
| id, organization_id | UUID | |
| number | int | UNIQUE `(organization_id, number)`; the counter |
| reference | text | UNIQUE `(organization_id, reference)`; the printed number, e.g. QO-002640. Made from the company's prefix and digits when the quotation is created, so changing the format later does not rename old quotations. Old rows were filled as `Q-` + 4 digits |
| project_id | UUID | required; composite FK → projects (the client comes through the project) |
| customer_name, customer_phone, customer_email, customer_address | text | **Copy** of the client, refreshed while DRAFT, frozen once sent |
| status | enum `quotation_status` | `DRAFT`, `SENT`, `ACCEPTED`, `REJECTED` |
| issue_date, valid_until | date | CHECK `valid_until >= issue_date` |
| subtotal, discount, tax_amount, total | decimal(18,2) | CHECKs: `0 <= discount <= subtotal`, `total = subtotal - discount + tax_amount` |
| tax_percent | decimal(5,2) | CHECK 0–100 |
| notes, terms | text | terms default from the company |
| sent_at, decided_at | timestamptz(3) | |
| version | int | |
| created_by_id, updated_by_id | UUID | composite FKs → organization_members |

| Index | Why |
|---|---|
| UNIQUE `(organization_id, number)` | No duplicate numbers; also the list, newest first |
| `(organization_id, status, number DESC)` | List filtered by status |
| `(organization_id, project_id)` | Quotations of one project |

### quotation_items (Phase 3)
Lines of a quotation; deleted with their quotation (`ON DELETE CASCADE`).

| Column | Type | Notes |
|---|---|---|
| quotation_id | UUID | composite FK → quotations, `ON DELETE CASCADE` |
| product_id | UUID, nullable | null for a line typed by hand |
| position | int | order on the page; UNIQUE `(quotation_id, position)` |
| code, description, unit, unit_price (decimal(14,2)) | | **Copy** of the product when added; later price changes do not touch it |
| memo | text, nullable | short note under the line, e.g. "645 W × 16 = 10 kW" |
| quantity | decimal(10,2) | CHECK `> 0` |
| line_total | decimal(18,2) | CHECK `line_total = round(quantity * unit_price, 2)` |

Rules:
- Totals are calculated on the server (rounding half up); the database checks refuse wrong sums.
- The next number comes from `UPDATE organizations SET last_quotation_number = last_quotation_number + 1
  ... RETURNING` inside the same transaction, so two saves never share a number.
- Sending moves the project NEW → QUOTED; accepting moves it to WON.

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
- `SUPER_ADMIN` comes only from signing the company up, so each company has one;
  it cannot be given through "add member".
- Members are disabled, not deleted, so history keeps who did what.
- An organization sees only its own memberships and the member's name and email, nothing about
  the person's other organizations.

## 4. Planned tables

Designs are confirmed in this file before each phase is implemented. The full proposal for
later phases is in [docs/database-design.pdf](docs/database-design.pdf) (v1; its role names
predate the Phase 1 decision above).

### Later phases
- Customers: assigned salesperson (not built; all staff see all clients for now).
- Follow-ups and activity timeline (Phase 4).
- Invoices and manual payments (Phase 3b): partial payments, payment history, idempotency keys
  (PROJECT_RULES §7, §10). No payment gateway.
- Audit log (PROJECT_RULES §15).

## 5. Open questions

- ~~Can two customers share a phone number?~~ Decided: yes, with a warning (section 3).
- Should a company choose the starting quotation number (e.g. when moving from another system)?
- What happens to an organization's data when the organization closes its account
  (`Restrict` today: an organization with customers cannot be deleted)?
