import request from 'supertest';
import {
  createTestApp,
  db,
  mailsTo,
  PASSWORD,
  uniqueEmail,
  type TestApp,
} from './helpers.js';

describe('Rate limits (e2e)', () => {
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

  it('blocks the 6th sign-up within a minute: no account, no email', async () => {
    const attempt = (email: string) =>
      request(app.getHttpServer()).post('/auth/signup').send({
        organizationName: 'Bot Solar',
        city: 'Lahore',
        address: '12 Mall Road',
        name: 'Bot',
        email,
        password: PASSWORD,
      });

    for (let i = 0; i < 5; i++) {
      await attempt(uniqueEmail('bot')).expect(201);
    }
    const blocked = uniqueEmail('bot-blocked');
    await attempt(blocked).expect(429);
    expect(mailsTo(blocked)).toHaveLength(0);
    expect(
      await db(app).user.findUnique({ where: { email: blocked } }),
    ).toBeNull();
  });
});
