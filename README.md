
# SolarDesk AI

An AI-powered solar business management platform designed to streamline customer management, quotations, sales follow-ups, and business operations.

## Vision

SolarDesk AI aims to bring customer relationships, product management, quotation workflows, and AI-powered business intelligence into one centralized platform.

## Planned Modules

- Customer CRM
- Solar product and pricing management
- Quotation management and PDF generation
- Sales pipeline and follow-up management
- WhatsApp Business Platform integration
- AI-powered business assistant
- Sales analytics and reporting

## Technology Stack

- Frontend: React, TypeScript
- Backend: Node.js, NestJS
- Database: PostgreSQL
- ORM: Prisma
- Cache and Queues: Redis, BullMQ
- AI: LLM APIs, pgvector
- Deployment: Docker

## Architecture

The application will initially follow a modular monolith architecture.

PostgreSQL will serve as the primary source of truth.

## Getting Started

### How the local setup works

- The **API (NestJS)** runs directly on your machine with Node.js.
- **Docker runs only the supporting services**: PostgreSQL 18 with pgvector, and Mailpit, a fake email inbox. Everyone gets the same versions without installing anything. The settings are in `docker-compose.yml`.
- Nothing is deployed. This setup is for local development only.

### Prerequisites

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) 26.13.1 (the version is in `.nvmrc`; with nvm, run `nvm use 26.13.1`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### 1. Get the code and install packages

```bash
git clone https://github.com/the-Learner005/solardesk-ai.git
cd solardesk-ai
npm ci
```

### 2. Create your environment files

There are two `.env` files. Neither is committed to Git.

```bash
# Windows (PowerShell)
copy .env.example .env
copy apps\api\.env.example apps\api\.env

# macOS / Linux
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

Then edit them:

| File | What to set |
|---|---|
| `.env` (root) | `POSTGRES_PASSWORD`: choose a password for your local database. Docker uses it to create the database user. |
| `apps/api/.env` | `DATABASE_URL`: put the **same password** in the connection string. |
| `apps/api/.env` | `JWT_SECRET`: at least 32 random characters. The file shows a command that generates one. |

> The password in the root `.env` and the one inside `DATABASE_URL` must match, or the API cannot log in to the database.

### 3. Start the database and the email inbox

From the project root:

```bash
docker compose up -d
docker compose ps    # wait until postgres shows "healthy"
```

Emails the app sends (sign-up codes, password-reset links) never reach real people in development. Read them at http://localhost:8025.

Docker reads the password only the **first time** it creates the database. If you change it later, the existing database keeps the old one.

### 4. Create the tables

```bash
cd apps/api
npx prisma migrate deploy   # creates the tables from prisma/migrations
npx prisma generate         # builds the Prisma client into src/generated/prisma
```

### 5. Run the API

Still in `apps/api`:

```bash
npm run start:dev
```

The setup works when the log shows:

```text
[PrismaService] Connected to PostgreSQL
[NestApplication] Nest application successfully started
```

The API runs at http://localhost:3000.

### Useful commands

Run these from `apps/api`:

| Command | What it does |
|---|---|
| `npm run start:dev` | Start the API and restart it on every file save |
| `npm run lint` | Check the code for problems |
| `npm test` | Run the unit tests |
| `npx prisma studio` | Browse the database in the browser |
| `npx prisma migrate dev --name <change>` | Create a new migration after editing `schema.prisma` |

Run these from the project root:

| Command | What it does |
|---|---|
| `docker compose stop` | Stop the database and Mailpit (your data is kept) |
| `docker compose up -d` | Start it again |

### Common problems

- **"Can't reach database server"**: Docker Desktop is not running, or the database container is stopped. Run `docker compose up -d`.
- **"Authentication failed"**: the password in `DATABASE_URL` does not match the root `.env`.
- **"DATABASE_URL is missing" or "Could not find Prisma Schema"**: you ran the command from the project root. Run it from `apps/api`.
- **Use `127.0.0.1`, not `localhost`, in `DATABASE_URL`.** On Windows, `localhost` can resolve to IPv6 and fail to connect.

## Project Status

Early development — project foundation and architecture setup.

## License

TBD
