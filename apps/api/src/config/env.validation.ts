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

  // Email settings. The defaults match Mailpit from docker-compose.yml, so
  // local development works without setting anything.
  const smtpPort = Number(config.SMTP_PORT ?? 1025);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error('SMTP_PORT must be a port number, e.g. 1025');
  }

  // Links in emails (password reset) point to the web app.
  const webAppUrl = config.WEB_APP_URL ?? 'http://localhost:5173';
  if (typeof webAppUrl !== 'string' || !URL.canParse(webAppUrl)) {
    throw new Error('WEB_APP_URL must be a full URL, e.g. http://localhost:5173');
  }

  return {
    ...config,
    SMTP_HOST: config.SMTP_HOST ?? '127.0.0.1',
    SMTP_PORT: smtpPort,
    MAIL_FROM: config.MAIL_FROM ?? 'Solar Pilot <no-reply@solarpilot.local>',
    WEB_APP_URL: webAppUrl.replace(/\/+$/, ''),
  };
}
