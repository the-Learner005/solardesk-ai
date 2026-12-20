import { createHash } from 'node:crypto';
import request from 'supertest';
import {
  bearer,
  createTestApp,
  db,
  latestCode,
  mailsTo,
  PASSWORD,
  uniqueEmail,
  type Session,
  type TestApp,
} from './helpers.js';

// Code and password routes allow 10 requests per minute per IP. Each
// describe block below starts its own app, so each has its own limit.
describe('Email verification (e2e)', () => {
  function signupBody(email: string) {
    return {
      organizationName: 'Solar Scholar',
      name: 'Anosh',
      email,
      password: PASSWORD,
    };
  }

  describe('sign-up and code', () => {
    let app: TestApp;
    const http = () => request(app.getHttpServer());
    const email = uniqueEmail('verify');

    beforeAll(async () => {
      app = await createTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it('sign-up creates a locked account and emails a 6-digit code, but no login token', async () => {
      const res = await http()
        .post('/auth/signup')
        .send(signupBody(email))
        .expect(201);
      expect(res.body).toEqual({ email, verificationRequired: true });

      expect(mailsTo(email)).toHaveLength(1);
      const code = latestCode(email);
      expect(code).toMatch(/^\d{6}$/);
      expect(mailsTo(email)[0].text).toContain(code);

      // Only a keyed hash is stored: not the code, not a plain SHA-256 of it.
      const tokens = await db(app).authToken.findMany({
        where: { user: { email } },
      });
      expect(tokens).toHaveLength(1);
      expect(tokens[0].tokenHash).not.toContain(code);
      expect(tokens[0].tokenHash).not.toBe(
        createHash('sha256').update(code).digest('hex'),
      );
    });

    it('login before verifying is refused, and does not send another code within a minute', async () => {
      const res = await http()
        .post('/auth/login')
        .send({ email, password: PASSWORD })
        .expect(403);
      expect(res.body.error).toBe('EMAIL_NOT_VERIFIED');
      expect(res.body.accessToken).toBeUndefined();
      expect(mailsTo(email)).toHaveLength(1);
    });

    it('a wrong password still gets the normal "incorrect" answer', async () => {
      await http()
        .post('/auth/login')
        .send({ email, password: 'wrong-password' })
        .expect(401);
    });

    it('rejects a wrong code', async () => {
      const wrong = latestCode(email) === '000000' ? '111111' : '000000';
      const res = await http()
        .post('/auth/verify-email')
        .send({ email, code: wrong })
        .expect(400);
      expect(res.body.message).toContain('incorrect or has expired');
    });

    it('the right code unlocks the account and logs in', async () => {
      const res = await http()
        .post('/auth/verify-email')
        .send({ email, code: latestCode(email) })
        .expect(200);
      const session = res.body as Session;
      expect(session.organizations).toEqual([
        { id: expect.any(String), name: 'Solar Scholar', role: 'SUPER_ADMIN' },
      ]);
      await http()
        .get('/auth/me')
        .set(bearer(session.accessToken))
        .expect(200);

      await http()
        .post('/auth/login')
        .send({ email, password: PASSWORD })
        .expect(200);
    });

    it('a code works only once', async () => {
      await http()
        .post('/auth/verify-email')
        .send({ email, code: latestCode(email) })
        .expect(400);
    });

    it('stops accepting a code after 5 wrong tries, even the right one', async () => {
      const other = uniqueEmail('guesser');
      await http().post('/auth/signup').send(signupBody(other)).expect(201);
      const right = latestCode(other);
      const wrong = right === '000000' ? '111111' : '000000';

      for (let i = 0; i < 5; i++) {
        await http()
          .post('/auth/verify-email')
          .send({ email: other, code: wrong })
          .expect(400);
      }
      const res = await http()
        .post('/auth/verify-email')
        .send({ email: other, code: right })
        .expect(400);
      expect(res.body.message).toContain('Too many wrong codes');
    });
  });

  describe('resending and guessing at the same time', () => {
    let app: TestApp;
    const http = () => request(app.getHttpServer());

    beforeAll(async () => {
      app = await createTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it('gives the same answer for an unknown email, and sends nothing', async () => {
      const nobody = uniqueEmail('nobody');
      const res = await http()
        .post('/auth/resend-code')
        .send({ email: nobody })
        .expect(200);
      expect(res.body).toEqual({ ok: true });
      expect(mailsTo(nobody)).toHaveLength(0);
    });

    it('sends a new code after a minute, and the old code stops working', async () => {
      const email = uniqueEmail('resend');
      await http().post('/auth/signup').send(signupBody(email)).expect(201);
      const oldCode = latestCode(email);

      // Within a minute: nothing new is sent.
      await http().post('/auth/resend-code').send({ email }).expect(200);
      expect(mailsTo(email)).toHaveLength(1);

      // Pretend the first code was sent two minutes ago.
      await db(app).authToken.updateMany({
        where: { user: { email } },
        data: { createdAt: new Date(Date.now() - 120_000) },
      });
      await http().post('/auth/resend-code').send({ email }).expect(200);
      expect(mailsTo(email)).toHaveLength(2);
      const newCode = latestCode(email);

      if (newCode !== oldCode) {
        await http()
          .post('/auth/verify-email')
          .send({ email, code: oldCode })
          .expect(400);
      }
      await http()
        .post('/auth/verify-email')
        .send({ email, code: newCode })
        .expect(200);
    });

    it('allows at most 5 guesses in total, even when sent all at once', async () => {
      const email = uniqueEmail('parallel');
      await http().post('/auth/signup').send(signupBody(email)).expect(201);
      const wrong = latestCode(email) === '000000' ? '111111' : '000000';

      const results = await Promise.all(
        Array.from({ length: 7 }, () =>
          http().post('/auth/verify-email').send({ email, code: wrong }),
        ),
      );
      expect(results.every((r) => r.status === 400)).toBe(true);

      const token = await db(app).authToken.findFirstOrThrow({
        where: { user: { email } },
      });
      expect(token.attempts).toBe(5);
    });
  });
});
