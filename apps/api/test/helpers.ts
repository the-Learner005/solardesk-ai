import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { MailService, type MailMessage } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export type TestApp = INestApplication<App>;

/**
 * Emails "sent" during tests. Tests never talk to a mail server: the real
 * MailService is replaced by this fake inbox, so tests can read the codes
 * and reset links.
 */
export const mailbox: MailMessage[] = [];

const fakeMail: Pick<MailService, 'send' | 'sendInBackground'> = {
  send: (message) => {
    mailbox.push(message);
    return Promise.resolve();
  },
  sendInBackground: (message) => {
    mailbox.push(message);
  },
};

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MailService)
    .useValue(fakeMail)
    .compile();
  const app = moduleRef.createNestApplication<TestApp>();
  await app.init();
  return app;
}

/** Direct database access, for setting up cases like "this link has expired". */
export function db(app: TestApp): PrismaService {
  return app.get(PrismaService);
}

/** A unique email per test, so tests never clash. */
export function uniqueEmail(label: string): string {
  return `${label}-${randomUUID()}@example.test`;
}

export const PASSWORD = 'correct-horse-battery';

export interface Session {
  accessToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    mustChangePassword: boolean;
  };
  organizations: { id: string; name: string; role: string }[];
}

/** All emails sent to this address, oldest first. */
export function mailsTo(email: string): MailMessage[] {
  return mailbox.filter((mail) => mail.to === email);
}

/** The 6-digit code from the newest sign-up email to this address. */
export function latestCode(email: string): string {
  const mail = mailsTo(email).findLast((m) => m.subject.startsWith('Confirm'));
  const code = mail?.text.match(/^(\d{6})$/m)?.[1];
  if (!code) {
    throw new Error(`No verification code was emailed to ${email}`);
  }
  return code;
}

/** The secret from the newest "confirm my email" link to this address. */
export function latestConfirmToken(email: string): string {
  const mail = mailsTo(email).findLast((m) => m.subject.startsWith('Confirm'));
  const token = mail?.text.match(
    /\/confirm-email#token=([A-Za-z0-9_-]{43})&/,
  )?.[1];
  if (!token) {
    throw new Error(`No confirm link was emailed to ${email}`);
  }
  return token;
}

/** The secret from the newest password-reset email to this address. */
export function latestResetToken(email: string): string {
  const mail = mailsTo(email).findLast((m) => m.subject.startsWith('Reset'));
  const token = mail?.text.match(/token=([A-Za-z0-9_-]{43})/)?.[1];
  if (!token) {
    throw new Error(`No reset link was emailed to ${email}`);
  }
  return token;
}

/** Signs up a new company, enters the emailed code, and returns the session. */
export async function signup(
  app: TestApp,
  overrides: Partial<{
    organizationName: string;
    city: string;
    address: string;
    name: string;
    email: string;
    password: string;
  }> = {},
): Promise<Session> {
  const body = {
    organizationName: 'Solar Scholar',
    city: 'Lahore',
    address: '12 Mall Road',
    name: 'Anosh',
    email: uniqueEmail('owner'),
    password: PASSWORD,
    ...overrides,
  };
  await request(app.getHttpServer())
    .post('/auth/signup')
    .send(body)
    .expect(201);
  return verifyEmail(app, body.email);
}

/** Enters the newest emailed code for this address and returns the session. */
export async function verifyEmail(
  app: TestApp,
  email: string,
): Promise<Session> {
  const res = await request(app.getHttpServer())
    .post('/auth/verify-email')
    .send({ email, code: latestCode(email) })
    .expect(200);
  return res.body as Session;
}

/**
 * Logs in. A first login of a member added by an admin is answered with
 * "verify your email" and a code; this enters the code, like the user would.
 */
export async function login(
  app: TestApp,
  email: string,
  password: string,
): Promise<Session> {
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email, password });
  if (res.status === 403 && res.body.error === 'EMAIL_NOT_VERIFIED') {
    return verifyEmail(app, email);
  }
  expect(res.status).toBe(200);
  return res.body as Session;
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
