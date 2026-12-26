import request from 'supertest';
import {
  bearer,
  createTestApp,
  login,
  mailsTo,
  signup,
  uniqueEmail,
  type Session,
  type TestApp,
} from './helpers.js';

// A real 1x1 PNG picture.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** Collects a binary answer (PDF, image) into one Buffer. */
function binary(
  res: unknown,
  done: (error: Error | null, body: Buffer) => void,
) {
  const stream = res as NodeJS.ReadableStream;
  const chunks: Buffer[] = [];
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  stream.on('end', () => done(null, Buffer.concat(chunks)));
}

const DESIGN = {
  quotationTheme: 'ocean-blue',
  themePrimary: '#A6CE39',
  themeSecondary: '',
  showCoverPage: true,
  quotationPrefix: 'QO-',
  quotationDigits: 6,
  quotationValidDays: 7,
  nextQuotationNumber: 2640,
};

describe('Quotation design, images and PDF (e2e)', () => {
  let app: TestApp;
  let anosh: Session;
  let bilal: Session;
  let member: Session;
  let client: Session;

  type Method = 'get' | 'post' | 'put' | 'delete';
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

  async function newQuotation(who: Session) {
    const customer = await call(who, 'post', '/customers', {
      name: 'Mr Ahmed',
      city: 'Islamabad',
    }).expect(201);
    const project = await call(who, 'post', '/projects', {
      customerId: customer.body.id,
      name: '10 kW hybrid',
    }).expect(201);
    const quotation = await call(who, 'post', '/quotations', {
      issueDate: '2026-12-03',
      validUntil: '2026-12-10',
      projectId: project.body.id,
      discount: '0',
      taxPercent: '0',
      items: [
        {
          description: 'Solar panels, LONGi 645 W bifacial',
          memo: '645w x 16 = 10 kW',
          unit: 'PIECE',
          quantity: '16',
          unitPrice: '27700',
        },
      ],
    }).expect(201);
    return quotation.body as { id: string; reference: string };
  }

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

  describe('design and numbering', () => {
    it('continues the numbering the company already uses', async () => {
      const res = await call(anosh, 'put', '/quotation-design', DESIGN).expect(
        200,
      );
      expect(res.body).toMatchObject({
        quotationTheme: 'ocean-blue',
        themePrimary: '#a6ce39', // stored in lower case
        themeSecondary: null, // empty: the theme's colour
        quotationPrefix: 'QO-',
        quotationDigits: 6,
        quotationValidDays: 7,
        nextQuotationNumber: 2640,
      });
      expect((await newQuotation(anosh)).reference).toBe('QO-002640');
      expect((await newQuotation(anosh)).reference).toBe('QO-002641');
    });

    it('never gives a used number again', async () => {
      const res = await call(anosh, 'put', '/quotation-design', {
        ...DESIGN,
        nextQuotationNumber: 5,
      }).expect(409);
      expect(res.body.message).toContain('at least');
    });

    it('finds a quotation by its printed number', async () => {
      const res = await call(
        anosh,
        'get',
        '/quotations?search=QO-002641',
      ).expect(200);
      expect(
        res.body.items.map((q: { reference: string }) => q.reference),
      ).toEqual(['QO-002641']);
    });

    it('checks every setting', async () => {
      for (const wrong of [
        { quotationTheme: 'pink' },
        { themePrimary: 'green' },
        { quotationDigits: 12 },
        { quotationPrefix: '<b>' },
      ]) {
        await call(anosh, 'put', '/quotation-design', {
          ...DESIGN,
          ...wrong,
        }).expect(400);
      }
    });

    it('only the super admin changes the design', async () => {
      await call(member, 'put', '/quotation-design', DESIGN).expect(403);
      await call(member, 'get', '/quotation-themes').expect(200);
    });
  });

  describe('company images', () => {
    it('saves a logo, shows it to members, and removes it', async () => {
      const saved = await call(anosh, 'put', '/images/logo')
        .attach('file', PNG, 'logo.png')
        .expect(200);
      expect(saved.body.images.logo).toEqual(expect.any(String));
      expect(saved.body.images.cover).toBeNull();

      const image = await call(member, 'get', '/images/logo')
        .buffer(true)
        .parse(binary)
        .expect(200)
        .expect('Content-Type', 'image/png');
      expect(Buffer.compare(image.body as Buffer, PNG)).toBe(0);

      const removed = await call(anosh, 'delete', '/images/logo').expect(200);
      expect(removed.body.images.logo).toBeNull();
      await call(anosh, 'get', '/images/logo').expect(404);
    });

    it('refuses files that are not pictures, whatever their name', async () => {
      await call(anosh, 'put', '/images/stamp')
        .attach('file', Buffer.from('<script>alert(1)</script>'), 'stamp.png')
        .expect(400);
      await call(anosh, 'put', '/images/stamp').expect(400); // no file at all
      await call(anosh, 'put', '/images/banner')
        .attach('file', PNG, 'x.png')
        .expect(400); // unknown kind
    });

    it('only the super admin uploads; other companies see nothing', async () => {
      await call(member, 'put', '/images/logo')
        .attach('file', PNG, 'x.png')
        .expect(403);
      await call(anosh, 'put', '/images/cover')
        .attach('file', PNG, 'x.png')
        .expect(200);
      await call(
        bilal,
        'get',
        '/images/cover',
        undefined,
        anosh.organizations[0].id,
      ).expect(404);
    });
  });

  describe('PDF', () => {
    it('makes the quotation PDF, with the line memo and product description saved', async () => {
      const quotation = await newQuotation(anosh);
      const saved = await call(
        anosh,
        'get',
        `/quotations/${quotation.id}`,
      ).expect(200);
      expect(saved.body.items[0].memo).toBe('645w x 16 = 10 kW');

      const res = await call(member, 'get', `/quotations/${quotation.id}/pdf`)
        .buffer(true)
        .parse(binary)
        .expect(200)
        .expect('Content-Type', 'application/pdf');
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
      expect(res.headers['content-disposition']).toContain(quotation.reference);
    });

    it('makes a preview with the saved design, for the super admin only', async () => {
      const res = await call(anosh, 'get', '/quotation-design/preview')
        .buffer(true)
        .parse(binary)
        .expect(200);
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
      await call(member, 'get', '/quotation-design/preview').expect(403);
    });

    it('client logins and other companies cannot get the PDF', async () => {
      const quotation = await newQuotation(anosh);
      await call(client, 'get', `/quotations/${quotation.id}/pdf`).expect(403);
      await call(
        bilal,
        'get',
        `/quotations/${quotation.id}/pdf`,
        undefined,
        anosh.organizations[0].id,
      ).expect(404);
      await call(bilal, 'get', `/quotations/${quotation.id}/pdf`).expect(404);
    });
  });

  describe('email to the client', () => {
    it('marks a draft as sent and emails the PDF from the company', async () => {
      const quotation = await newQuotation(anosh);
      const to = uniqueEmail('ahmed');
      const res = await call(
        member,
        'post',
        `/quotations/${quotation.id}/email`,
        {
          to,
          message: 'Dear Mr Ahmed,\n\nPlease find our quotation attached.',
          version: 1,
        },
      ).expect(200);
      expect(res.body.status).toBe('SENT');

      const [mail] = mailsTo(to);
      expect(mail.subject).toContain(quotation.reference);
      expect(mail.fromName).toBe('Solar Scholar');
      expect(mail.usesLayout).toBe(false);
      expect(mail.attachments?.[0].contentType).toBe('application/pdf');
      expect(mail.attachments?.[0].content.subarray(0, 5).toString()).toBe(
        '%PDF-',
      );

      // Sending again keeps it sent; an old version is refused.
      await call(member, 'post', `/quotations/${quotation.id}/email`, {
        to,
        message: 'Reminder',
        version: res.body.version,
      }).expect(200);
      await call(member, 'post', `/quotations/${quotation.id}/email`, {
        to,
        message: 'Reminder',
        version: 1,
      }).expect(409);
      expect(mailsTo(to)).toHaveLength(2);
    });

    it('checks the address, and keeps clients and other companies out', async () => {
      const quotation = await newQuotation(anosh);
      const body = { to: 'not-an-email', message: 'Hi', version: 1 };
      await call(
        anosh,
        'post',
        `/quotations/${quotation.id}/email`,
        body,
      ).expect(400);
      const ok = { ...body, to: uniqueEmail('x') };
      await call(
        client,
        'post',
        `/quotations/${quotation.id}/email`,
        ok,
      ).expect(403);
      await call(bilal, 'post', `/quotations/${quotation.id}/email`, ok).expect(
        404,
      );
    });
  });

  describe('products', () => {
    it('keeps a long description for quotations', async () => {
      const description =
        'LONGi Hi-MO X10 645 W bifacial. 12-year product and 25-year performance warranty.';
      const res = await call(anosh, 'post', '/products', {
        code: 'sp-1003',
        name: 'Solar panel 645 W',
        description,
        category: 'PANEL',
        unit: 'PIECE',
        unitPrice: '27700',
      }).expect(201);
      expect(res.body).toMatchObject({ code: 'SP-1003', description });
      const found = await call(
        member,
        'get',
        '/products?search=bifacial',
      ).expect(200);
      expect(found.body.items).toHaveLength(1);
    });
  });
});
