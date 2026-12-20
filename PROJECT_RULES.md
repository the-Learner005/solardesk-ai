# Solar Pilot — Project-Wide Engineering Rules & Architecture Standards

Before implementing any feature, carefully review these rules. These are mandatory engineering standards for the entire Solar Pilot project.

Your responsibility is not just to make features work. You must build the application with proper architecture, security, data integrity, maintainability, and scalability from the beginning.

## 1. First, establish permanent project documentation

Create and maintain the following documentation files in the project root:

- `PROJECT_RULES.md` — These engineering rules and standards.
- `ARCHITECTURE.md` — Application architecture, modules, responsibilities, and important technical decisions.
- `DATABASE_DESIGN.md` — Database relationships, tenant isolation, constraints, indexes, and data integrity rules.
- `IMPLEMENTATION_STATUS.md` — Completed features, pending work, known limitations, and important technical decisions.

Before implementing a new feature:
1. Read these documents.
2. Check the existing implementation.
3. Follow the existing architecture.
4. Update the documentation when an architectural decision or important implementation detail changes.

Do not silently introduce a different architectural approach.

## 2. Technology stack

Use the following stack unless explicitly instructed otherwise:

- Backend: NestJS + TypeScript
- Frontend: React + TypeScript
- Database: PostgreSQL
- ORM: Prisma
- Cache and background jobs: Redis + BullMQ when needed
- API communication: REST APIs
- Authentication and authorization: Secure, server-side implementation

Prefer a modular monolith initially. Do not introduce microservices without a clear business or technical requirement.

## 3. Multi-tenant architecture

Solar Pilot is a multi-organization SaaS application.

Use:
- One PostgreSQL database.
- One shared database schema.
- Shared tables for all organizations.
- An `organizationId` on every organization-owned record.

Important rules:

- Every organization-owned record must belong to an organization.
- Every tenant-specific query must be scoped by `organizationId`.
- Never trust an `organizationId` supplied by the frontend without validating the authenticated user's membership.
- A user can belong to multiple organizations.
- A user's role and permissions must be determined by their membership in a particular organization.
- Never allow one organization to access another organization's data.
- Apply tenant isolation to list, detail, create, update, delete, search, export, reports, background jobs, and file access.
- Ensure nested relations also belong to the same organization.

Where appropriate, use composite unique constraints and composite foreign keys to prevent cross-organization relationships at the database level.

Consider PostgreSQL Row-Level Security (RLS) as an additional security layer, but do not enable it without understanding its interaction with Prisma and connection pooling.

## 4. Authentication and authorization

Authentication and authorization are separate concerns.

Authentication answers: Who is the user?

Authorization answers: What is this user allowed to do in this organization?

Rules:

- Never rely on frontend checks for security.
- Enforce permissions in the backend.
- Check organization membership on every protected organization-specific operation.
- Implement role-based access control (RBAC).
- Keep roles and permissions extensible.
- Do not assume a user has the same role across all organizations.
- Prevent insecure direct object references (IDOR).
- Verify ownership and organization access before returning or modifying records.
- Protect sensitive operations with explicit permission checks.
- Do not expose sensitive information in API responses or logs.

A user changing an ID in an API request must never be able to access another organization's record.

## 5. Database design and integrity

Design the database carefully before implementing each module.

Rules:

- Use proper relational database design and normalization.
- Avoid unnecessary duplication.
- Use foreign keys and appropriate constraints.
- Use unique constraints where business rules require uniqueness.
- Use appropriate data types.
- Use `Decimal`/PostgreSQL numeric types for monetary values. Never use floating-point types for financial calculations.
- Use UTC for timestamps and handle timezone conversion at the application boundary.
- Use soft deletion only where there is a real business requirement.
- Define deletion behavior explicitly (`Restrict`, `Cascade`, or other appropriate behavior).
- Do not delete historical financial or inventory records casually.
- Keep important business history and audit information.

For quotations and invoices, save snapshots of item descriptions, quantities, prices, taxes, and totals. Historical documents must not change when a product's current price or description changes.

For inventory, maintain a stock movement ledger. Do not rely only on manually editable stock quantities.

## 6. Concurrency control

Assume multiple users can work in the same organization simultaneously.

Every operation that can create conflicting updates must be designed for concurrency.

Examples:
- Two users selling the same inventory item.
- Two users updating the same quotation.
- Two users creating records that must have unique numbers.
- Two users modifying the same project or customer.

Rules:

- Use PostgreSQL transactions for operations involving multiple related database changes.
- Use atomic database operations wherever possible.
- Never implement critical stock checks as a separate read followed by an unconditional update.
- Use conditional updates, row-level locking, or optimistic concurrency control where appropriate.
- Use version fields for records that require optimistic locking.
- Handle unique constraint violations and transaction conflicts gracefully.
- Avoid race conditions in sequential document-number generation.
- Never assume that requests will execute one at a time.

For example, inventory must never become negative because two users attempted to sell the last available item simultaneously.

## 7. Idempotency

Implement idempotency for operations where duplicate execution could create incorrect business data.

Examples:
- Creating invoices.
- Confirming quotations.
- Recording inventory movements.
- Recording manual payments.
- Processing external webhooks in the future.

Rules:

- Use idempotency keys where appropriate.
- Store the key with a suitable uniqueness constraint, scoped to the organization and operation.
- Store enough information to identify whether a repeated request is the same operation.
- Repeated requests with the same key and same payload must not create duplicate records.
- Reusing a key with a different payload must be rejected.
- Handle simultaneous requests with the same key safely.
- Keep the business operation and its idempotency record consistent using database transactions.

Do not add idempotency indiscriminately to every read-only endpoint.

## 8. Database indexes and query optimization

Database performance must be considered during schema design, not only after the database becomes slow.

Rules:

- Add indexes based on actual query patterns.
- Add indexes for frequently filtered columns, foreign keys, sorting, and commonly used combinations.
- For multi-tenant tables, evaluate composite indexes beginning with `organizationId`.
- Consider composite indexes such as:
  - `(organizationId, createdAt)`
  - `(organizationId, status)`
  - `(organizationId, customerId)`
- Add unique indexes for business rules that require uniqueness.
- Avoid unnecessary indexes because they increase storage and slow down writes.
- Do not blindly index every column.

Query optimization rules:

- Avoid N+1 queries.
- Avoid fetching entire tables when only a subset is required.
- Use pagination for large lists.
- Select only the fields required by the API.
- Avoid unnecessary nested Prisma `include` operations.
- Use aggregation in the database instead of loading large datasets into application memory.
- Review expensive queries using PostgreSQL `EXPLAIN ANALYZE`.
- Monitor slow queries.
- Avoid unnecessary database round trips.
- Ensure background jobs do not load huge datasets into memory at once.

Whenever a feature introduces a new query pattern, evaluate whether existing indexes support it.

## 9. Transactions and business consistency

Use transactions when a business operation involves multiple changes that must succeed or fail together.

Examples:
- Creating a quotation and its items.
- Converting a quotation into an invoice.
- Recording a manual payment and updating invoice balances.
- Creating a stock movement and updating inventory balances.
- Updating related project and customer information.

Rules:

- Do not leave partially completed business operations.
- Keep transactions as short as possible.
- Do not make slow external API calls while holding database transactions open.
- Handle transaction failures and rollbacks correctly.
- Ensure calculated totals and balances remain consistent.

## 10. Payments — initial scope

Solar Pilot will NOT use online payment gateways in its initial version.

Customers will pay manually, for example:
- Cash.
- Direct bank transfer.
- Deposit into the company's bank account.
- Other manually recorded payment methods.

Therefore:

- Do not implement Stripe, PayPal, PayFast, or any other payment gateway.
- Do not create payment gateway integrations or gateway webhooks.
- Do not implement online card processing.
- Do not introduce payment gateway credentials or infrastructure.

However, Solar Pilot must support internal payment recording and tracking.

The system should be able to:
- Record a manually received payment.
- Record payment date, amount, method, reference number, and notes.
- Associate the payment with the appropriate invoice.
- Track paid amount, outstanding amount, and payment status.
- Support partial payments.
- Maintain payment history and audit information.
- Prevent duplicate payment records where appropriate.
- Restrict payment creation, editing, and deletion according to permissions.

Manual payment records must be stored safely and consistently. Do not confuse recording a payment with actually processing money.

Design the internal payment module so that a payment gateway could be integrated in the future, but do not implement gateway functionality now.

## 11. Caching and Redis

Use Redis when there is a measurable reason, not simply because it is available.

Potential uses:
- Frequently accessed reference data.
- Session or temporary data where appropriate.
- Background job queues.
- Rate limiting.
- Expensive calculations or aggregations.

Rules:

- Include `organizationId` in tenant-specific cache keys.
- Define cache expiration policies.
- Invalidate or update cache entries when underlying data changes.
- Avoid serving stale financial or inventory information without a deliberate consistency strategy.
- Do not use Redis as the primary source of truth for business records.
- PostgreSQL remains the source of truth.

## 12. Background jobs and reliable events

Use BullMQ for tasks that do not need to block an API response.

Examples:
- Sending emails.
- Generating large reports.
- Processing uploaded documents.
- AI processing.
- Bulk imports and exports.

Rules:

- Jobs must be retry-safe.
- Avoid duplicate business operations when jobs are retried.
- Handle failed jobs and provide appropriate monitoring.
- Include organization context in tenant-specific jobs.
- Never trust organization IDs or record IDs inside jobs without validating their relationships.

For important events that must not be lost between a database commit and queue publishing, consider the transactional outbox pattern.

Do not introduce an outbox for every simple operation without a clear reliability requirement.

## 13. API design and validation

Rules:

- Use DTOs and server-side validation.
- Validate all incoming user input.
- Never trust frontend-calculated totals, prices, balances, permissions, or ownership.
- Recalculate important financial values on the backend.
- Use appropriate HTTP status codes.
- Return consistent API response structures.
- Handle errors centrally.
- Avoid exposing internal stack traces or database details.
- Apply rate limiting to sensitive endpoints.
- Use appropriate request size limits.
- Keep API contracts clear and documented.

## 14. Security

Security is a requirement from the first implementation.

Rules:

- Hash passwords using a secure password hashing algorithm.
- Never store plaintext passwords.
- Protect authentication tokens and sessions.
- Store secrets in environment variables or a proper secrets manager.
- Never commit credentials or `.env` files.
- Use least-privilege database and service credentials.
- Prevent SQL injection and unsafe raw queries.
- Protect against XSS, CSRF, and other relevant web vulnerabilities.
- Validate file uploads, file types, and file sizes.
- Restrict access to uploaded files by organization and permission.
- Avoid leaking sensitive information through logs.
- Use HTTPS in production.

## 15. Audit logs and history

Important business actions should be traceable.

Record relevant events such as:
- Who created or updated a record.
- Who changed a quotation or invoice.
- Who recorded or modified a payment.
- Who adjusted inventory.
- Who changed user roles or permissions.
- When the action occurred.

Include organization context, actor, entity, action, timestamp, and relevant change information where appropriate.

Do not store passwords, tokens, or other secrets in audit logs.

Keep audit history separate from ordinary application logs.

## 16. Scalability and application architecture

Build for future growth without overengineering the initial version.

Rules:

- Use a modular monolith.
- Keep modules separated by business responsibility.
- Avoid circular dependencies.
- Keep controllers thin and business logic in appropriate services.
- Use dependency injection properly.
- Keep the application stateless where practical.
- Do not rely on local server memory for shared business state.
- Store uploaded files in object storage rather than relying on a single application server's local filesystem in production.
- Make it possible to run multiple backend instances behind a load balancer in the future.
- Use connection pooling appropriately.
- Avoid opening excessive database connections.

Do not introduce microservices, database sharding, or complex distributed infrastructure prematurely.

## 17. Testing requirements

Do not consider a feature complete just because it works in one happy-path scenario.

Add tests for:

- Normal business flows.
- Invalid input.
- Unauthorized access.
- Cross-organization access attempts.
- Duplicate requests.
- Concurrent operations.
- Database constraint violations.
- Transaction rollback.
- Partial payments and balance calculations.
- Inventory consistency.

For critical business operations, include integration tests against PostgreSQL rather than relying exclusively on mocked database behavior.

## 18. Database migrations and production safety

Rules:

- Use Prisma migrations for schema changes.
- Never casually modify the production database schema.
- Do not use `prisma db push` as a production migration strategy.
- Review generated migrations before applying them.
- Avoid destructive changes without a migration plan.
- Consider backward-compatible expand-and-contract migrations for important schema changes.
- Maintain automated database backups.
- Understand point-in-time recovery (PITR).
- Test database restoration periodically.

## 19. Monitoring and performance

Prepare the application for production monitoring.

Track:
- API response times.
- Error rates.
- Database query performance.
- Slow queries.
- Background job failures.
- Queue delays.
- Memory and CPU usage.
- Database connection usage.

Use structured logs and correlation/request IDs to trace problems across API requests and background jobs.

Evaluate P95 and P99 response times instead of relying only on average response time.

## 20. AI-assisted development rules

You are expected to act as a senior software architect and engineer, not merely a code generator.

Before implementing any feature:

1. Understand the business requirement.
2. Inspect the existing code and database structure.
3. Identify the modules and tables affected.
4. Identify possible security and tenant-isolation risks.
5. Identify concurrency and duplicate-request risks.
6. Identify database indexes and query-performance implications.
7. Identify transaction and data-integrity requirements.
8. Decide whether background processing is necessary.
9. Implement the simplest robust solution.
10. Add tests and update documentation.

If a requirement is ambiguous and could affect database design, security, or business logic, ask before making assumptions.

Do not:
- Rewrite working architecture unnecessarily.
- Add libraries without a reason.
- Create unnecessary abstractions.
- Overengineer features.
- Ignore existing conventions.
- Hide errors with broad catch blocks.
- Mark incomplete work as complete.
- Implement only the happy path.

When reviewing your own implementation, actively look for security vulnerabilities, race conditions, N+1 queries, missing indexes, tenant data leaks, and inconsistent database state.

## 21. Responsive, mobile-first UI

Owners and sales staff use Solar Pilot on their phones, often at customer sites. Every screen must work well on a phone, not only on a desktop.

Rules:

- Design every page and component mobile-first: start from a phone width (360 px), then add tablet and desktop layouts with Tailwind breakpoints (`sm`, `md`, `lg`).
- No sideways scrolling of the page on phones. Show wide tables as stacked cards on phones, and as tables from `md` up.
- Touch targets are at least 44 × 44 px.
- Forms use one column on phones. Dialogs and sheets fit the screen height and scroll inside.
- Respect safe areas (notch and home bar) on fixed bars.
- Check every new or changed screen at phone, tablet and desktop widths before marking it done.

## 22. Implementation decision rule

For every feature, prioritize in this order:

1. Correct business behavior.
2. Security and organization data isolation.
3. Data integrity and concurrency safety.
4. Maintainability and clear architecture.
5. Query and database performance.
6. Scalability.
7. Simplicity.

Do not sacrifice correctness or security for speed of implementation.

At the same time, do not build infrastructure for hypothetical millions of users before it is needed.

**Final instruction:** Treat this document as the permanent engineering standard for Solar Pilot. Follow it throughout the project and proactively flag any proposed implementation that violates these rules. Do not begin feature implementation until you have reviewed the existing project and created or updated the documentation.
