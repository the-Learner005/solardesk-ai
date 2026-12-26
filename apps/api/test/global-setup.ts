import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

// Runs once before all e2e tests: creates/migrates the test database and
// empties it, so every run starts clean.
export async function setup() {
  execSync('npx prisma migrate deploy', {
    cwd: join(import.meta.dirname, '..'),
    stdio: 'inherit',
    env: process.env,
  });

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    await prisma.$executeRaw`TRUNCATE TABLE quotation_items, quotations, products, projects, auth_tokens, organization_members, customers, users, organizations`;
  } finally {
    await prisma.$disconnect();
  }
}
