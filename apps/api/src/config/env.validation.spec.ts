import { validateEnv } from './env.validation.js';

const base = {
  DATABASE_URL: 'postgresql://localhost/test',
  JWT_SECRET: 'x'.repeat(32),
};
const live = {
  ...base,
  NODE_ENV: 'production',
  WEB_APP_URL: 'https://app.example.test',
  SMTP_HOST: 'smtp.example.test',
  SMTP_USER: 'user',
  SMTP_PASSWORD: 'password',
  MAIL_FROM_ADDRESS: 'no-reply@example.test',
};

describe('email settings', () => {
  it('uses Mailpit in development', () => {
    expect(validateEnv(base)).toMatchObject({
      SMTP_HOST: '127.0.0.1',
      MAIL_FROM_NAME: 'Solar Pilot',
    });
  });

  it('accepts complete production settings', () => {
    expect(validateEnv(live)).toMatchObject({
      MAIL_FROM_ADDRESS: 'no-reply@example.test',
    });
  });

  it.each(['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM_ADDRESS'])(
    'refuses to start in production without %s',
    (name) => {
      expect(() => validateEnv({ ...live, [name]: '' })).toThrow(name);
    },
  );

  it('refuses reset links without https in production', () => {
    expect(() =>
      validateEnv({ ...live, WEB_APP_URL: 'http://app.example.test' }),
    ).toThrow('https');
  });

  it('refuses a sender that is not one plain address', () => {
    expect(() =>
      validateEnv({ ...base, MAIL_FROM_ADDRESS: 'a@b.co, c@d.co' }),
    ).toThrow('MAIL_FROM_ADDRESS');
  });
});
