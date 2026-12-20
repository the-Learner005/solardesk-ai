import request from 'supertest';
import {
  bearer,
  createTestApp,
  login as loginAs,
  mailsTo,
  PASSWORD,
  signup,
  uniqueEmail,
  type Session,
  type TestApp,
} from './helpers.js';

describe('Organizations and members (e2e)', () => {
  let app: TestApp;
  let anosh: Session; // SUPER_ADMIN of Solar Scholar
  let bilal: Session; // SUPER_ADMIN of BH Solar, a different company
  let solarScholarId: string;
  let bhSolarId: string;

  beforeAll(async () => {
    app = await createTestApp();
    anosh = await signup(app, { name: 'Anosh', email: uniqueEmail('anosh') });
    bilal = await signup(app, {
      organizationName: 'BH Solar',
      name: 'Bilal',
      email: uniqueEmail('bilal'),
    });
    solarScholarId = anosh.organizations[0].id;
    bhSolarId = bilal.organizations[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  function addMember(
    token: string,
    orgId: string,
    body: Record<string, unknown>,
  ) {
    return http()
      .post(`/organizations/${orgId}/members`)
      .set(bearer(token))
      .send(body);
  }

  // A new member's first login also enters the emailed code (see helpers.ts).
  function login(email: string, password: string): Promise<Session> {
    return loginAs(app, email, password);
  }

  describe('adding members', () => {
    let sajjadEmail: string;

    it('a SUPER_ADMIN adds a new person, who can then log in', async () => {
      sajjadEmail = uniqueEmail('sajjad');
      const res = await addMember(anosh.accessToken, solarScholarId, {
        name: 'Sajjad',
        email: sajjadEmail,
        role: 'ADMIN',
        temporaryPassword: 'temporary-pass-1',
      }).expect(201);
      expect(res.body).toEqual({
        linkedExistingAccount: false,
        member: {
          id: expect.any(String),
          role: 'ADMIN',
          status: 'ACTIVE',
          createdAt: expect.any(String),
          user: { id: expect.any(String), name: 'Sajjad', email: sajjadEmail },
        },
      });

      // First login: Sajjad proves the email is his with an emailed code.
      const sajjad = await login(sajjadEmail, 'temporary-pass-1');
      expect(mailsTo(sajjadEmail)).toHaveLength(1);
      expect(sajjad.user.mustChangePassword).toBe(true);
      expect(sajjad.organizations).toEqual([
        { id: solarScholarId, name: 'Solar Scholar', role: 'ADMIN' },
      ]);
    });

    it('an ADMIN can list members but cannot add them', async () => {
      const sajjad = await login(sajjadEmail, 'temporary-pass-1');

      const list = await http()
        .get(`/organizations/${solarScholarId}/members`)
        .set(bearer(sajjad.accessToken))
        .expect(200);
      expect(list.body.map((m: { role: string }) => m.role)).toEqual([
        'SUPER_ADMIN',
        'ADMIN',
      ]);
      expect(JSON.stringify(list.body)).not.toContain('passwordHash');

      await addMember(sajjad.accessToken, solarScholarId, {
        name: 'Someone',
        email: uniqueEmail('someone'),
        role: 'MEMBER',
        temporaryPassword: 'temporary-pass-1',
      }).expect(403);
    });

    it('a MEMBER cannot list members', async () => {
      const email = uniqueEmail('member');
      await addMember(anosh.accessToken, solarScholarId, {
        name: 'Usman',
        email,
        role: 'MEMBER',
        temporaryPassword: 'temporary-pass-1',
      }).expect(201);
      const usman = await login(email, 'temporary-pass-1');

      await http()
        .get(`/organizations/${solarScholarId}/members`)
        .set(bearer(usman.accessToken))
        .expect(403);
    });

    it('needs a temporary password for a brand-new account', async () => {
      await addMember(anosh.accessToken, solarScholarId, {
        name: 'No Password',
        email: uniqueEmail('nopass'),
        role: 'CLIENT',
      }).expect(400);
    });

    it('cannot give the SUPER_ADMIN role', async () => {
      await addMember(anosh.accessToken, solarScholarId, {
        name: 'Boss',
        email: uniqueEmail('boss'),
        role: 'SUPER_ADMIN',
        temporaryPassword: 'temporary-pass-1',
      }).expect(400);
    });

    it('cannot add the same person twice', async () => {
      await addMember(anosh.accessToken, solarScholarId, {
        name: 'Sajjad',
        email: sajjadEmail,
        role: 'MEMBER',
      }).expect(409);
    });

    it('links an existing account without touching its password', async () => {
      // Bilal adds Anosh (who already has an account) to BH Solar.
      const res = await addMember(bilal.accessToken, bhSolarId, {
        name: 'A different name',
        email: anosh.user.email,
        role: 'ADMIN',
        temporaryPassword: 'bilal-chose-this',
      }).expect(201);
      expect(res.body.linkedExistingAccount).toBe(true);
      expect(res.body.member.user.name).toBe('Anosh');

      // Anosh still logs in with his own password, and now sees both companies.
      const again = await login(anosh.user.email, PASSWORD);
      expect(again.organizations).toEqual([
        { id: solarScholarId, name: 'Solar Scholar', role: 'SUPER_ADMIN' },
        { id: bhSolarId, name: 'BH Solar', role: 'ADMIN' },
      ]);
      await http()
        .post('/auth/login')
        .send({ email: anosh.user.email, password: 'bilal-chose-this' })
        .expect(401);
    });
  });

  describe('company isolation', () => {
    it("hides another company's details and members", async () => {
      // Bilal is not a member of Solar Scholar.
      await http()
        .get(`/organizations/${solarScholarId}`)
        .set(bearer(bilal.accessToken))
        .expect(404);
      await http()
        .get(`/organizations/${solarScholarId}/members`)
        .set(bearer(bilal.accessToken))
        .expect(404);
      await addMember(bilal.accessToken, solarScholarId, {
        name: 'Intruder',
        email: uniqueEmail('intruder'),
        role: 'ADMIN',
        temporaryPassword: 'temporary-pass-1',
      }).expect(404);
    });

    it('answers "not found" for a malformed or unknown organization id', async () => {
      await http()
        .get('/organizations/not-a-uuid')
        .set(bearer(anosh.accessToken))
        .expect(404);
      await http()
        .get('/organizations/00000000-0000-7000-8000-000000000000')
        .set(bearer(anosh.accessToken))
        .expect(404);
    });

    it('needs a token', async () => {
      await http().get(`/organizations/${solarScholarId}`).expect(401);
      await http()
        .post('/organizations')
        .send({ name: 'No Token Solar' })
        .expect(401);
    });
  });

  describe('companies', () => {
    it('shows a company to its members, with their role', async () => {
      const res = await http()
        .get(`/organizations/${solarScholarId}`)
        .set(bearer(anosh.accessToken))
        .expect(200);
      expect(res.body).toMatchObject({
        id: solarScholarId,
        name: 'Solar Scholar',
        role: 'SUPER_ADMIN',
      });
    });

    it('a logged-in user creates another company and becomes its SUPER_ADMIN', async () => {
      const res = await http()
        .post('/organizations')
        .set(bearer(anosh.accessToken))
        .send({
          name: 'Anosh Energy',
          city: ' Islamabad ',
          address: 'Office 4,\n  Blue Area',
        })
        .expect(201);
      expect(res.body).toMatchObject({
        city: 'Islamabad',
        address: 'Office 4, Blue Area',
        name: 'Anosh Energy',
        role: 'SUPER_ADMIN',
      });

      const me = await http()
        .get('/auth/me')
        .set(bearer(anosh.accessToken))
        .expect(200);
      expect(
        me.body.organizations.map((o: { name: string }) => o.name),
      ).toEqual(['Solar Scholar', 'BH Solar', 'Anosh Energy']);
    });
  });
});
