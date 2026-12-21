import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

// End-to-end tests run against a separate database, "<your database>_test",
// so they never touch your development data. It is created and migrated
// automatically by test/global-setup.ts.
const envFile = join(import.meta.dirname, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function testDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) {
    throw new Error('Set DATABASE_URL (or TEST_DATABASE_URL) in apps/api/.env');
  }
  const url = new URL(devUrl);
  url.pathname = `${url.pathname}_test`;
  return url.toString();
}

const databaseUrl = testDatabaseUrl();
if (!new URL(databaseUrl).pathname.endsWith('_test')) {
  throw new Error('Refusing to run e2e tests: the database name must end with _test');
}

// Used by global-setup.ts (this process) and by the test workers.
process.env.DATABASE_URL = databaseUrl;
process.env.JWT_SECRET = 'e2e-only-secret-that-is-at-least-32-characters';
// Uploaded test images go to a temporary folder, never to apps/api/storage.
process.env.STORAGE_DIR = join(tmpdir(), 'solarpilot-e2e-storage');

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    env: {
      DATABASE_URL: process.env.DATABASE_URL,
      JWT_SECRET: process.env.JWT_SECRET,
      STORAGE_DIR: process.env.STORAGE_DIR,
    },
    // Files share one database, so run them one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
