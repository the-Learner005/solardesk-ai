import request from 'supertest';
import {
  bearer,
  createTestApp,
  db,
  PASSWORD,
  signup,
  uniqueEmail,
  type Session,
  type TestApp,
} from './helpers.js';

// Note: every test here comes from the same IP. Per app, keep sign-up within
// 5 calls and the other password routes within 10 (the limits per minute).
describe('Auth (e2e)', () => {
  let app: TestApp;
  let anosh: Session;

  beforeAll(async () => {
    app = await createTestApp();
    anosh = await signup(app, { email: uniqueEmail('anosh') });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  describe('sign-up', () => {
    it('creates the user, the company and a SUPER_ADMIN membership', async () => {
      expect(anosh.accessToken).toEqual(expect.any(String));
      expect(anosh.user).toEqual({
        id: expect.any(String),
        name: 'Anosh',
        email: anosh.user.email,
        mustChangePassword: false,
      });
      expect(anosh.organizations).toEqual([
        { id: expect.any(String), name: 'Solar Scholar', role: 'SUPER_ADMIN' },
      ]);
      expect(JSON.stringify(anosh)).not.toContain('passwordHash');

      const me = await http()
        .get('/auth/me')
        .set(bearer(anosh.accessToken))
        .expect(200);
      expect(me.body).toEqual({
        user: anosh.user,
        organizations: anosh.organizations,
      });
    });

    it('rejects an email that already has an account, in any letter case', async () => {
      const res = await http()
        .post('/auth/signup')
        .send({
          organizationName: 'BH Solar',
          city: 'Lahore',
          address: '12 Mall Road',
          name: 'Someone',
          email: anosh.user.email.toUpperCase(),
          password: PASSWORD,
        })
        .expect(409);
      expect(res.body.message).toContain('already exists');
    });

    it('lets only one of two simultaneous sign-ups with the same email succeed', async () => {
      const email = uniqueEmail('race');
      const body = {
        organizationName: 'Race Solar',
        city: 'Lahore',
        address: '12 Mall Road',
        name: 'Racer',
        email,
        password: PASSWORD,
      };
      const results = await Promise.all([
        http().post('/auth/signup').send(body),
        http().post('/auth/signup').send(body),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 409,
      ]);
    });
  });

  describe('sign-up input', () => {
    // Its own app, so these calls have their own rate limit.
    let inputApp: TestApp;
    const http = () => request(inputApp.getHttpServer());

    beforeAll(async () => {
      inputApp = await createTestApp();
    });

    afterAll(async () => {
      await inputApp.close();
    });

    it('rejects invalid input', async () => {
      const res = await http()
        .post('/auth/signup')
        .send({
          organizationName: 'X Solar',
          city: 'Lahore',
          address: '12 Mall Road',
          name: 'Ali',
          email: 'not-an-email',
          password: 'short',
        })
        .expect(400);
      expect(res.body.message).toEqual(
        expect.arrayContaining([
          'email must be an email',
          'password must be longer than or equal to 8 characters',
        ]),
      );
    });

    it("saves the company's city and address, and requires both", async () => {
      const organization = await db(app).organization.findUniqueOrThrow({
        where: { id: anosh.organizations[0].id },
      });
      expect(organization).toMatchObject({
        city: 'Lahore',
        address: '12 Mall Road',
      });

      const res = await http()
        .post('/auth/signup')
        .send({
          organizationName: 'Nowhere Solar',
          name: 'Ali',
          email: uniqueEmail('nowhere'),
          password: PASSWORD,
        })
        .expect(400);
      const message = String(res.body.message);
      expect(message).toContain('city');
      expect(message).toContain('address');
    });

    it('rejects fields that are not allowed', async () => {
      await http()
        .post('/auth/signup')
        .send({
          organizationName: 'X Solar',
          city: 'Lahore',
          address: '12 Mall Road',
          name: 'Ali',
          email: uniqueEmail('extra'),
          password: PASSWORD,
          role: 'SUPER_ADMIN',
        })
        .expect(400);
    });
  });

  describe('login', () => {
    it('returns a token and the companies for the right password', async () => {
      const res = await http()
        .post('/auth/login')
        .send({
          email: `  ${anosh.user.email.toUpperCase()} `,
          password: PASSWORD,
        })
        .expect(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.organizations).toEqual(anosh.organizations);
    });

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const wrongPassword = await http()
        .post('/auth/login')
        .send({ email: anosh.user.email, password: 'wrong-password' })
        .expect(401);
      const unknownEmail = await http()
        .post('/auth/login')
        .send({ email: uniqueEmail('nobody'), password: PASSWORD })
        .expect(401);
      expect(wrongPassword.body.message).toBe('Email or password is incorrect');
      expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    });
  });

  describe('protected routes', () => {
    it('need a token', async () => {
      await http().get('/auth/me').expect(401);
    });

    it('reject a fake or tampered token', async () => {
      await http().get('/auth/me').set(bearer('not.a.token')).expect(401);
      const tampered = `${anosh.accessToken.slice(0, -2)}xx`;
      await http().get('/auth/me').set(bearer(tampered)).expect(401);
    });
  });

  describe('change password', () => {
    let user: Session;

    beforeAll(async () => {
      user = await signup(app, { name: 'Sara', email: uniqueEmail('sara') });
    });

    it('refuses a wrong current password', async () => {
      await http()
        .post('/auth/change-password')
        .set(bearer(user.accessToken))
        .send({
          currentPassword: 'wrong-password',
          newPassword: 'new-password-123',
        })
        .expect(400);
    });

    it('changes the password and logs out old sessions', async () => {
      const res = await http()
        .post('/auth/change-password')
        .set(bearer(user.accessToken))
        .send({ currentPassword: PASSWORD, newPassword: 'new-password-123' })
        .expect(200);

      // The new token works; the old one no longer does.
      await http()
        .get('/auth/me')
        .set(bearer(res.body.accessToken))
        .expect(200);
      await http().get('/auth/me').set(bearer(user.accessToken)).expect(401);

      await http()
        .post('/auth/login')
        .send({ email: user.user.email, password: 'new-password-123' })
        .expect(200);
      await http()
        .post('/auth/login')
        .send({ email: user.user.email, password: PASSWORD })
        .expect(401);
    });
  });
});
