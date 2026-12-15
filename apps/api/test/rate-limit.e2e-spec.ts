import request from 'supertest';
import { createTestApp, uniqueEmail, type TestApp } from './helpers.js';

describe('Login rate limit (e2e)', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('blocks the 11th login attempt within a minute', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: uniqueEmail('guess'), password: 'guessing-123' });

    for (let i = 0; i < 10; i++) {
      await attempt().expect(401);
    }
    await attempt().expect(429);
  });
});
