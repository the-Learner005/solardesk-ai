// Runs once at startup. If a required setting is missing, stop the app
// immediately with a clear message, instead of failing later.
export function validateEnv(config: Record<string, unknown>) {
  const databaseUrl = config.DATABASE_URL;
  if (typeof databaseUrl !== 'string' || databaseUrl === '') {
    throw new Error('DATABASE_URL is missing. Add it to apps/api/.env');
  }

  // The key that signs login tokens. Anyone who knows it can create tokens,
  // so it must be long, random and never committed.
  const jwtSecret = config.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET is missing or shorter than 32 characters. Add it to apps/api/.env',
    );
  }

  return config;
}
