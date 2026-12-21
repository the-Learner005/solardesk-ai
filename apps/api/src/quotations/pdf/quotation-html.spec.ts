import { QUOTATION_THEMES } from '../../config/quotation-themes.js';
import {
  esc,
  formatAmount,
  formatPhone,
  quotationHtml,
  textOn,
  type PdfData,
} from './quotation-html.js';
import { en } from './text/en.js';

function data(
  overrides: Partial<PdfData['quotation']> = {},
  showCoverPage = true,
): PdfData {
  return {
    text: en,
    theme: QUOTATION_THEMES['solar-green'],
    company: {
      name: 'Solar Scholar',
      phone: '+923215368282',
      phone2: null,
      email: 'info@example.com',
      website: null,
      address: 'Plaza A-8',
      city: 'Islamabad',
      branchAddress: null,
      showCoverPage,
    },
    images: { logo: null, cover: null, stamp: null },
    quotation: {
      reference: 'QO-002640',
      status: 'SENT',
      issueDate: '2026-12-03',
      validUntil: '2026-12-04',
      customerName: 'Mr Ahmed',
      customerPhone: null,
      customerEmail: null,
      customerAddress: 'Islamabad',
      notes: null,
      terms: '1. 60% advance',
      subtotal: '1673200',
      discount: '0',
      taxPercent: '0',
      taxAmount: '0',
      total: '1673200',
      createdBy: 'Anosh',
      createdAt: new Date('2026-12-03T10:00:00Z'),
      projectName: '10 kW hybrid',
      systemSizeKw: '10',
      items: [
        {
          code: 'SP-1003',
          description: 'Solar panels',
          memo: '645w*16',
          unit: 'PIECE',
          quantity: '16',
          unitPrice: '27700',
          lineTotal: '443200',
        },
      ],
      ...overrides,
    },
  };
}

describe('quotationHtml', () => {
  it('prints user text as text, never as HTML', () => {
    const html = quotationHtml(
      data({ customerName: '<script>alert(1)</script>' }),
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('shows the number, amounts and the words from the language file', () => {
    const html = quotationHtml(data());
    expect(html).toContain('QO-002640');
    expect(html).toContain('1,673,200');
    expect(html).toContain('443,200');
    expect(html).toContain(en.statuses.SENT);
    expect(html).toContain('03 Dec 2026');
  });

  it('has a cover page only when the company wants one', () => {
    expect(quotationHtml(data({}, true))).toContain('class="cover"');
    expect(quotationHtml(data({}, false))).not.toContain('class="cover"');
  });

  it('marks drafts', () => {
    expect(quotationHtml(data({ status: 'DRAFT' }))).toContain('class="draft"');
    expect(quotationHtml(data())).not.toContain('class="draft"');
  });
});

describe('pdf helpers', () => {
  it('escapes the five HTML characters', () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });

  it('groups amounts and keeps decimals only when needed', () => {
    expect(formatAmount('1673200', 'en-GB')).toBe('1,673,200');
    expect(formatAmount('1673200.00', 'en-GB')).toBe('1,673,200');
    expect(formatAmount('10.5', 'en-GB')).toBe('10.50');
  });

  it('prints phones the way people write them', () => {
    expect(formatPhone('+923215368282')).toBe('0321 5368282');
    expect(formatPhone('+442079460000')).toBe('+442079460000');
  });

  it('picks readable text for any colour', () => {
    expect(textOn('#1a5f96')).toBe('#ffffff');
    expect(textOn('#a6ce39')).toBe('#1f2328');
  });
});
