// Runs once at startup. If a required setting is missing, stop the app
// immediately with a clear message, instead of failing later.
export function validateEnv(config: Record<string, unknown>) {
  const databaseUrl = config.DATABASE_URL;

  if (typeof databaseUrl !== 'string' || databaseUrl === '') {
    throw new Error('DATABASE_URL is missing. Add it to apps/api/.env');
  }

  return config;
}