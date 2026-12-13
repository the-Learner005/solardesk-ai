import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, env } from 'prisma/config';

// Load apps/api/.env for local development. In CI and production,
// DATABASE_URL comes from the real environment, so the file is optional.
const envFile = join(import.meta.dirname, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // env() stops with a clear error if DATABASE_URL is missing.
    url: env('DATABASE_URL'),
  },
});
