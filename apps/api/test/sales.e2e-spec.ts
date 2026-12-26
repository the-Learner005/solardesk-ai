import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  bearer,
  createTestApp,
  db,
  login,
  signup,
  uniqueEmail,
  type Session,
  type TestApp,
} from './helpers.js';

const DATES = { issueDate: '2026-12-21', validUntil: '2026-12-31' };

describe('Clients, projects, products and quotations (e2e)', () => {
  let app: TestApp;
  let anosh: Session; // Solar Scholar
  let bilal: Session; // BH Solar, another company
  let member: Session; // MEMBER of Solar Scholar
  let client: Session; // CLIENT of Solar Scholar

  type Method = 'get' | 'post' | 'put' | 'delete';

  /** A request inside the person's own company, or the one given. */
  function call(
    who: Session,
    method: Method,
    path: string,
    body?: object,
    orgId = who.organizations[0].id,
  ) {
    return request(app.getHttpServer())
      [method](`/organizations/${orgId}${path}`)
      .set(bearer(who.accessToken))
      .send(body);
  }

  async function addMember(role: string): Promise<Session> {
    const email = uniqueEmail(role.toLowerCase());
    await call(anosh, 'post', '/members', {
      name: role,
      email,
      role,
      temporaryPassword: 'temporary-pass-1',
    }).expect(201);
    return login(app, email, 'temporary-pass-1');
  }

  async function newProject(who: Session) {
    const customer = await call(who, 'post', '/customers', {
      name: 'Mr Kamran',
      address: 'House 5',
      city: 'Lahore',
    }).expect(201);
    const project = await call(who, 'post', '/projects', {
      customerId: customer.body.id,
      name: 'House, 10 kW',
      systemSizeKw: '10',
    }).expect(201);
    return { customer: customer.body, project: project.body };
  }

  const line = (over: object = {}) => ({
    description: 'Solar panel 645W',
    unit: 'PIECE',
    quantity: '16',
    unitPrice: '27700',
    ...over,
  });

  const quote = (projectId: string, over: object = {}) => ({
    ...DATES,
    projectId,
    items: [line()],
    discount: '0',
    taxPercent: '0',
    ...over,
  });

  beforeAll(async () => {
    app = await createTestApp();
    anosh = await signup(app);
    bilal = await signup(app, { organizationName: 'BH Solar', name: 'Bilal' });
    member = await addMember('MEMBER');
    client = await addMember('CLIENT');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('clients', () => {
    it('saves, searches and pages', async () => {
      await call(member, 'post', '/customers', {
        name: '  Ali   Raza ',
        phone: '0300-123 4567',
        email: '',
        city: 'Lahore',
      })
        .expect(201)
        .expect((res) => {
          expect(res.body).toMatchObject({
            name: 'Ali Raza',
            phone: '+923001234567',
            email: null,
            version: 1,
            createdBy: { user: { name: 'MEMBER' } },
          });
        });
      for (const search of ['raza', '0300 123', '+92300', 'LAHORE']) {
        const res = await call(
          anosh,
          'get',
          `/customers?search=${encodeURIComponent(search)}`,
        ).expect(200);
        expect(res.body).toMatchObject({ total: 1, page: 1, pageSize: 20 });
      }
      // % is plain text in a search, not "anything".
      const res = await call(anosh, 'get', '/customers?search=%25').expect(200);
      expect(res.body.total).toBe(0);
    });

    it('warns about a phone number that is already used, then allows it', async () => {
      const body = { name: 'Sara', phone: '+92 300 1234567' };
      const res = await call(anosh, 'post', '/customers', body).expect(409);
      expect(res.body.error).toBe('SAME_PHONE');
      await call(anosh, 'post', '/customers', {
        ...body,
        allowSamePhone: true,
      }).expect(201);
      // Another company is never told about our clients.
      await call(bilal, 'post', '/customers', body).expect(201);
    });

    it('refuses to overwrite a change made by someone else', async () => {
      const { customer } = await newProject(anosh);
      const path = `/customers/${customer.id}`;
      await call(anosh, 'put', path, { name: 'One', version: 1 }).expect(200);
      const res = await call(member, 'put', path, {
        name: 'Two',
        version: 1,
      }).expect(409);
      expect(res.body.error).toBe('EDIT_CONFLICT');
    });

    it.each([
      { name: ' ' },
      { name: 'A', phone: '12ab' },
      { name: 'A', email: 'not-an-email' },
      { name: 'A', organizationId: randomUUID() },
    ])('rejects bad input %j', async (body) => {
      await call(anosh, 'post', '/customers', body).expect(400);
    });
  });

  describe('products', () => {
    const panel = {
      code: 'sp-1003',
      name: 'Solar panel 645W',
      category: 'PANEL',
      unit: 'PIECE',
      unitPrice: '27700.50',
    };

    it('only admins change products; members can read them', async () => {
      await call(member, 'post', '/products', panel).expect(403);
      const res = await call(anosh, 'post', '/products', panel).expect(201);
      expect(res.body).toMatchObject({ code: 'SP-1003', unitPrice: '27700.5' });
      const list = await call(member, 'get', '/products?category=PANEL');
      expect(list.body.total).toBe(1);
    });

    it('a code is used once per company', async () => {
      await call(anosh, 'post', '/products', panel).expect(409);
      await call(bilal, 'post', '/products', panel).expect(201);
    });

    it('hides a product instead of deleting it', async () => {
      const { body } = await call(anosh, 'post', '/products', {
        ...panel,
        code: 'OLD-1',
      }).expect(201);
      await call(anosh, 'put', `/products/${body.id}`, {
        ...panel,
        code: 'OLD-1',
        active: false,
        version: 1,
      }).expect(200);
      const shown = await call(anosh, 'get', '/products?search=OLD-1');
      expect(shown.body.total).toBe(0);
      const all = await call(
        anosh,
        'get',
        '/products?search=OLD-1&includeHidden=true',
      );
      expect(all.body.total).toBe(1);
    });

    it.each(['-5', '1e9', '10.555', '', 27700])(
      'rejects the price %j',
      async (unitPrice) => {
        await call(anosh, 'post', '/products', {
          ...panel,
          code: 'BAD-1',
          unitPrice,
        }).expect(400);
      },
    );
  });

  describe('quotations', () => {
    it('goes from start to end: draft, sent, accepted', async () => {
      const { project, customer } = await newProject(anosh);
      const product = await call(anosh, 'post', '/products', {
        code: 'IN-2002/1',
        name: 'Inverter 12kW',
        category: 'INVERTER',
        unit: 'PIECE',
        unitPrice: '335000',
      }).expect(201);

      const created = await call(
        member,
        'post',
        '/quotations',
        quote(project.id, {
          items: [
            line(),
            line({
              productId: product.body.id,
              description: 'Inverter 12kW',
              quantity: '1',
              unitPrice: '335000',
            }),
          ],
          discount: '8200',
          taxPercent: '10',
          terms: '60% advance',
        }),
      ).expect(201);
      expect(created.body).toMatchObject({
        status: 'DRAFT',
        ...DATES,
        customerName: 'Mr Kamran',
        customerAddress: 'House 5, Lahore',
        subtotal: '778200',
        taxAmount: '77000',
        total: '847000',
        items: [
          { position: 1, code: null, lineTotal: '443200' },
          { position: 2, code: 'IN-2002/1', lineTotal: '335000' },
        ],
      });
      const path = `/quotations/${created.body.id}`;
      const statusOfProject = async () =>
        (await call(anosh, 'get', `/projects/${project.id}`)).body.status;

      // Cannot be accepted before it is sent.
      await call(anosh, 'put', `${path}/status`, {
        status: 'ACCEPTED',
        version: 1,
      }).expect(409);

      const sent = await call(anosh, 'put', `${path}/status`, {
        status: 'SENT',
        version: 1,
      }).expect(200);
      expect(sent.body.sentAt).not.toBeNull();
      expect(await statusOfProject()).toBe('QUOTED');

      // Frozen now: no edit, no delete, and later changes do not reach it.
      await call(anosh, 'put', path, {
        ...DATES,
        items: [line()],
        discount: '0',
        taxPercent: '0',
        version: 2,
      }).expect(409);
      await call(anosh, 'delete', path).expect(409);
      await call(anosh, 'put', `/customers/${customer.id}`, {
        name: 'New name',
        version: 1,
      }).expect(200);
      await call(anosh, 'put', `/products/${product.body.id}`, {
        code: 'IN-2002/1',
        name: 'Inverter 12kW',
        category: 'INVERTER',
        unit: 'PIECE',
        unitPrice: '999999',
        active: true,
        version: 1,
      }).expect(200);
      const later = await call(anosh, 'get', path).expect(200);
      expect(later.body).toMatchObject({
        customerName: 'Mr Kamran',
        total: '847000',
      });

      const accepted = await call(anosh, 'put', `${path}/status`, {
        status: 'ACCEPTED',
        version: 2,
      }).expect(200);
      expect(accepted.body.decidedAt).not.toBeNull();
      expect(await statusOfProject()).toBe('WON');

      // Undo a mistake.
      await call(anosh, 'put', `${path}/status`, {
        status: 'SENT',
        version: 3,
      }).expect(200);
      expect(await statusOfProject()).toBe('QUOTED');

      // A revision is a new draft; the first one stays as it was.
      const copy = await call(anosh, 'post', `${path}/copy`, {
        issueDate: '2026-12-25',
        validUntil: '2027-01-05',
      }).expect(201);
      expect(copy.body).toMatchObject({
        status: 'DRAFT',
        number: created.body.number + 1,
        customerName: 'New name',
        total: '847000',
        terms: '60% advance',
        issueDate: '2026-12-25',
      });
    });

    it('edits a draft, but not over someone else’s edit', async () => {
      const { project } = await newProject(anosh);
      const { body } = await call(
        anosh,
        'post',
        '/quotations',
        quote(project.id),
      ).expect(201);
      const edit = (who: Session, quantity: string) =>
        call(who, 'put', `/quotations/${body.id}`, {
          ...DATES,
          items: [line({ quantity }), line({ quantity: '1' })],
          discount: '0',
          taxPercent: '0',
          version: 1,
        });
      const results = await Promise.all([edit(anosh, '2'), edit(member, '3')]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        200, 409,
      ]);
      const winner = results.find((r) => r.status === 200)!;
      const saved = await call(anosh, 'get', `/quotations/${body.id}`);
      expect(saved.body.total).toBe(winner.body.total);
      expect(saved.body.items).toHaveLength(2);
      await call(anosh, 'delete', `/quotations/${body.id}`).expect(200);
      await call(anosh, 'get', `/quotations/${body.id}`).expect(404);
    });

    it('gives every quotation its own number, even at the same moment', async () => {
      const { project } = await newProject(bilal);
      const results = await Promise.all(
        Array.from({ length: 8 }, () =>
          call(bilal, 'post', '/quotations', quote(project.id)),
        ),
      );
      // A company starts at 1, whatever other companies have.
      expect(
        results.map((r) => r.body.number as number).sort((a, b) => a - b),
      ).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      const found = await call(bilal, 'get', '/quotations?search=Q-0003');
      expect(found.body.items.map((q: { number: number }) => q.number)).toEqual(
        [3],
      );
    });

    it('a failed save leaves nothing behind and uses no number', async () => {
      const { project } = await newProject(bilal);
      const before = await db(app).organization.findUniqueOrThrow({
        where: { id: bilal.organizations[0].id },
      });
      await call(
        bilal,
        'post',
        '/quotations',
        quote(project.id, { items: [line({ productId: randomUUID() })] }),
      ).expect(400);
      const after = await db(app).organization.findUniqueOrThrow({
        where: { id: bilal.organizations[0].id },
      });
      expect(after.lastQuotationNumber).toBe(before.lastQuotationNumber);
    });

    it.each([
      ['no items', { items: [] }],
      ['zero quantity', { items: [line({ quantity: '0' })] }],
      ['negative price', { items: [line({ unitPrice: '-1' })] }],
      ['unknown unit', { items: [line({ unit: 'Solar Panels' })] }],
      ['its own total', { total: '1' }],
      ['a discount above the subtotal', { discount: '443201' }],
      ['tax above 100', { taxPercent: '100.01' }],
      ['a day that does not exist', { issueDate: '2026-02-30' }],
      ['an end before the start', { validUntil: '2026-12-20' }],
    ])('rejects %s', async (_name, over) => {
      const { project } = await newProject(anosh);
      await call(anosh, 'post', '/quotations', quote(project.id, over)).expect(
        400,
      );
    });
  });

  describe('who can see what', () => {
    it('another company cannot reach or use our records', async () => {
      const { customer, project } = await newProject(anosh);
      const quotation = await call(
        anosh,
        'post',
        '/quotations',
        quote(project.id),
      ).expect(201);
      const product = await call(anosh, 'post', '/products', {
        code: 'SECRET-1',
        name: 'Secret',
        category: 'OTHER',
        unit: 'PIECE',
        unitPrice: '1',
      }).expect(201);
      const ours = anosh.organizations[0].id;
      const paths = [
        `/customers/${customer.id}`,
        `/projects/${project.id}`,
        `/quotations/${quotation.body.id}`,
      ];
      for (const path of paths) {
        await call(bilal, 'get', path, undefined, ours).expect(404);
        // Our id inside their own company.
        await call(bilal, 'get', path).expect(404);
      }
      await call(bilal, 'delete', paths[2]).expect(404);
      await call(bilal, 'put', `${paths[2]}/status`, {
        status: 'SENT',
        version: 1,
      }).expect(404);
      await call(bilal, 'post', `${paths[2]}/copy`, DATES).expect(404);
      await call(bilal, 'post', '/projects', {
        customerId: customer.id,
        name: 'Stolen',
      }).expect(400);
      await call(bilal, 'post', '/quotations', quote(project.id)).expect(400);

      const theirs = await newProject(bilal);
      await call(
        bilal,
        'post',
        '/quotations',
        quote(theirs.project.id, {
          items: [line({ productId: product.body.id })],
        }),
      ).expect(400);
    });

    it('client logins and visitors see none of it', async () => {
      for (const path of [
        '/customers',
        '/projects',
        '/products',
        '/quotations',
      ]) {
        await call(client, 'get', path).expect(403);
        await request(app.getHttpServer())
          .get(`/organizations/${anosh.organizations[0].id}${path}`)
          .expect(401);
      }
    });

    it('only the super admin changes the company details', async () => {
      const body = {
        name: 'Solar Scholar',
        phone: '042 35712345',
        email: 'info@solarscholar.test',
        address: '12 Mall Road',
        city: 'Lahore',
        quotationTerms: '60% advance',
      };
      await call(member, 'put', '', body).expect(403);
      const res = await call(anosh, 'put', '', body).expect(200);
      expect(res.body).toMatchObject({
        ...body,
        phone: '+924235712345',
        role: 'SUPER_ADMIN',
      });
    });
  });
});
