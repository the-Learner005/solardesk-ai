/** True for the fake inbox (Mailpit): on this computer or in Docker Compose. */
export function isLocalMailHost(host: string): boolean {
  return ['127.0.0.1', 'localhost', '::1', 'mailpit'].includes(host);
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : fallback;
}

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
    throw new Error(
      'WEB_APP_URL must be a full URL, e.g. http://localhost:5173',
    );
  }

  const inProduction = config.NODE_ENV === 'production';
  if (inProduction && new URL(webAppUrl).protocol !== 'https:') {
    throw new Error(
      'WEB_APP_URL must start with https:// in production: reset links are secret',
    );
  }

  const smtpHost = text(config.SMTP_HOST, '127.0.0.1');
  if (inProduction && !config.SMTP_HOST) {
    throw new Error(
      'SMTP_HOST is missing. Production needs a real mail server',
    );
  }
  // A real mail server needs a login, and a sender address it knows.
  if (!isLocalMailHost(smtpHost)) {
    for (const name of ['SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM_ADDRESS']) {
      if (text(config[name], '') === '') {
        throw new Error(`${name} is missing. ${smtpHost} needs it`);
      }
    }
  }

  // Who the emails come from.
  const fromAddress = text(
    config.MAIL_FROM_ADDRESS,
    'no-reply@solarpilot.local',
  );
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(fromAddress)) {
    throw new Error(
      'MAIL_FROM_ADDRESS must be one email address, e.g. no-reply@solarpilot.com',
    );
  }

  // Behind a front door (Caddy), every request seems to come from Caddy.
  // TRUST_PROXY=1 tells the API to read the visitor's real address from the
  // header Caddy adds, so the rate limit counts each visitor separately.
  const trustProxy = Number(config.TRUST_PROXY ?? 0);
  if (!Number.isInteger(trustProxy) || trustProxy < 0 || trustProxy > 5) {
    throw new Error(
      'TRUST_PROXY must be the number of proxies in front of the API (0 to 5)',
    );
  }

  return {
    ...config,
    TRUST_PROXY: trustProxy,
    PDF_CHROME_NO_SANDBOX: config.PDF_CHROME_NO_SANDBOX === 'true',
    // Uploaded files (logos, cover images). Relative paths start at apps/api.
    STORAGE_DIR: text(config.STORAGE_DIR, 'storage'),
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    MAIL_FROM_NAME: text(config.MAIL_FROM_NAME, 'Solar Pilot'),
    MAIL_FROM_ADDRESS: fromAddress,
    WEB_APP_URL: webAppUrl.replace(/\/+$/, ''),
  };
}
