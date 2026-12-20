import request from 'supertest';
import {
  bearer,
  createTestApp,
  db,
  latestResetToken,
  mailsTo,
  PASSWORD,
  signup,
  uniqueEmail,
  type Session,
  type TestApp,
} from './helpers.js';

// Password routes allow 10 requests per minute per IP; this file stays under that.
describe('Forgot and reset password (e2e)', () => {
  let app: TestApp;
  let anosh: Session;
  const http = () => request(app.getHttpServer());
  const NEW_PASSWORD = 'brand-new-password-1';

  beforeAll(async () => {
    app = await createTestApp();
    anosh = await signup(app, { email: uniqueEmail('anosh') });
  });

  afterAll(async () => {
    await app.close();
  });

  /** Makes the user's earlier reset emails look older than the 1-minute cooldown. */
  async function skipCooldown(email: string) {
    await db(app).authToken.updateMany({
      where: { user: { email }, purpose: 'RESET_PASSWORD' },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });
  }

  it('gives the same answer for an unknown email, and sends nothing', async () => {
    const nobody = uniqueEmail('nobody');
    const res = await http()
      .post('/auth/forgot-password')
      .send({ email: nobody })
      .expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(mailsTo(nobody)).toHaveLength(0);
  });

  it('emails a reset link, at most once a minute', async () => {
    const email = anosh.user.email;
    const res = await http()
      .post('/auth/forgot-password')
      .send({ email })
      .expect(200);
    expect(res.body).toEqual({ ok: true });

    const resetMails = mailsTo(email).filter((m) =>
      m.subject.startsWith('Reset'),
    );
    expect(resetMails).toHaveLength(1);
    expect(resetMails[0].text).toContain(
      'http://localhost:5173/reset-password#token=',
    );

    await http().post('/auth/forgot-password').send({ email }).expect(200);
    expect(
      mailsTo(email).filter((m) => m.subject.startsWith('Reset')),
    ).toHaveLength(1);
  });

  it('rejects a made-up link', async () => {
    await http()
      .post('/auth/reset-password')
      .send({ token: 'x'.repeat(43), newPassword: NEW_PASSWORD })
      .expect(400);
  });

  it('sets the new password, logs in, and logs out every other device', async () => {
    const token = latestResetToken(anosh.user.email);
    const res = await http()
      .post('/auth/reset-password')
      .send({ token, newPassword: NEW_PASSWORD })
      .expect(200);
    const session = res.body as Session;
    expect(session.user.email).toBe(anosh.user.email);

    await http().get('/auth/me').set(bearer(session.accessToken)).expect(200);
    await http().get('/auth/me').set(bearer(anosh.accessToken)).expect(401);

    await http()
      .post('/auth/login')
      .send({ email: anosh.user.email, password: PASSWORD })
      .expect(401);
    await http()
      .post('/auth/login')
      .send({ email: anosh.user.email, password: NEW_PASSWORD })
      .expect(200);
  });

  it('a link works only once', async () => {
    await http()
      .post('/auth/reset-password')
      .send({
        token: latestResetToken(anosh.user.email),
        newPassword: 'another-password-2',
      })
      .expect(400);
  });

  it('an expired link does not work', async () => {
    const email = anosh.user.email;
    await skipCooldown(email);
    await http().post('/auth/forgot-password').send({ email }).expect(200);
    const token = latestResetToken(email);

    await db(app).authToken.updateMany({
      where: { user: { email }, purpose: 'RESET_PASSWORD', usedAt: null },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await http()
      .post('/auth/reset-password')
      .send({ token, newPassword: 'another-password-2' })
      .expect(400);
  });

  it('unlocks an account that was never verified, because the link proves the email', async () => {
    const email = uniqueEmail('unverified');
    await http()
      .post('/auth/signup')
      .send({
        organizationName: 'Late Solar',
        city: 'Lahore',
        address: '12 Mall Road',
        name: 'Late',
        email,
        password: PASSWORD,
      })
      .expect(201);

    await http().post('/auth/forgot-password').send({ email }).expect(200);
    await http()
      .post('/auth/reset-password')
      .send({ token: latestResetToken(email), newPassword: NEW_PASSWORD })
      .expect(200);

    await http()
      .post('/auth/login')
      .send({ email, password: NEW_PASSWORD })
      .expect(200);
  });
});
