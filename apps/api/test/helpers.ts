import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

export type TestApp = INestApplication<App>;

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<TestApp>();
  await app.init();
  return app;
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

/** Signs up a new company and returns the session. */
export async function signup(
  app: TestApp,
  overrides: Partial<{
    organizationName: string;
    name: string;
    email: string;
    password: string;
  }> = {},
): Promise<Session> {
  const res = await request(app.getHttpServer())
    .post('/auth/signup')
    .send({
      organizationName: 'Solar Scholar',
      name: 'Anosh',
      email: uniqueEmail('owner'),
      password: PASSWORD,
      ...overrides,
    })
    .expect(201);
  return res.body as Session;
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
