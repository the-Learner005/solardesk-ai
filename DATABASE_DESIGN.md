# SolarDesk AI — Database Design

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
The tenant: a solar company using SolarDesk.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | text | required |
| phone, email, address | text | optional |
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

## 4. Planned tables

Designs are confirmed in this file before each phase is implemented.

### Phase 1: Login
- **users**: the person: name, email, password hash. Not tenant-owned; a user may belong to
  several organizations. Email unique across the system (it is the login identifier).
- **organization_members**: joins a user to an organization, with the user's role in that
  organization (`OWNER`, `SALESPERSON`; kept extensible). One row per user per organization
  (unique `(organization_id, user_id)`).

### Later phases
- Customers (Phase 2): assigned salesperson, status (new, quoted, won, lost) → index `(organization_id, status)`.
- Products, quotations, quotation items (Phase 3): quotation items store snapshots of description,
  quantity, unit price, tax and totals; totals calculated on the server; quotation numbers
  generated without race conditions.
- Follow-ups and activity timeline (Phase 4).
- Invoices and manual payments (later): partial payments, payment history, idempotency keys
  (PROJECT_RULES §7, §10). No payment gateway.
- Audit log (PROJECT_RULES §15).

## 5. Open questions

- Can two customers in the same organization share a phone number or email?
- What happens to an organization's data when the organization closes its account
  (`Restrict` today: an organization with customers cannot be deleted)?
