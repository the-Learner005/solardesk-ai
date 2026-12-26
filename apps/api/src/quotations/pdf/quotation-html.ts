// Builds the quotation as one HTML page; Chrome (Puppeteer) turns it into the PDF.
// Pure function: data in, HTML out. Every piece of user text goes through esc(),
// so a client named "<script>" prints as text and never runs.

import type { QuotationTheme } from '../../config/quotation-themes.js';
import { businessConfig } from '../../config/business.config.js';
import { fill, type PdfText } from './text/index.js';

export interface PdfItem {
  code: string | null;
  description: string;
  memo: string | null;
  unit: keyof PdfText['units'];
  quantity: string;
  unitPrice: string;
  lineTotal: string;
}

export interface PdfData {
  text: PdfText;
  theme: QuotationTheme;
  company: {
    name: string;
    phone: string | null;
    phone2: string | null;
    email: string | null;
    website: string | null;
    address: string | null;
    city: string | null;
    branchAddress: string | null;
    showCoverPage: boolean;
  };
  /** Images as data: URLs, so Chrome never has to fetch anything. */
  images: { logo: string | null; cover: string | null; stamp: string | null };
  quotation: {
    reference: string;
    status: keyof PdfText['statuses'];
    issueDate: string; // 2026-12-03
    validUntil: string;
    customerName: string;
    customerPhone: string | null;
    customerEmail: string | null;
    customerAddress: string | null;
    notes: string | null;
    terms: string | null;
    subtotal: string;
    discount: string;
    taxPercent: string;
    taxAmount: string;
    total: string;
    createdBy: string | null;
    createdAt: Date;
    projectName: string;
    systemSizeKw: string | null;
    items: PdfItem[];
  };
}

export function esc(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Text with its line breaks kept. */
const lines = (value: string | null) => esc(value).replace(/\n/g, '<br>');

/** "+923001234567" -> "0300 1234567" (same as the web app). */
export function formatPhone(phone: string): string {
  const code = businessConfig.phone.defaultCountryCode;
  const mobile = new RegExp(`^\\${code}(3\\d{2})(\\d{7})$`).exec(phone);
  if (mobile) return `0${mobile[1]} ${mobile[2]}`;
  return phone.startsWith(code) ? `0${phone.slice(code.length)}` : phone;
}

/** "1673200.50" -> "1,673,200.50"; whole numbers without decimals. */
export function formatAmount(value: string, locale: string): string {
  const [whole, decimals = ''] = value.split('.');
  const grouped = new Intl.NumberFormat(locale).format(BigInt(whole || '0'));
  return /[1-9]/.test(decimals)
    ? `${grouped}.${decimals.padEnd(2, '0')}`
    : grouped;
}

/** "2026-12-03" -> "03 Dec 2026". */
export function formatDay(day: string | Date, locale: string): string {
  const date = typeof day === 'string' ? new Date(`${day}T00:00:00Z`) : day;
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: typeof day === 'string' ? 'UTC' : undefined,
  }).format(date);
}

/** A colour with transparency: "#a6ce39" + 0.2 -> "rgba(166, 206, 57, 0.2)". */
function alpha(hex: string, opacity: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`;
}

export function quotationHtml(data: PdfData): string {
  const { text, theme, company, images, quotation: q } = data;
  const money = (v: string) => formatAmount(v, text.locale);
  const day = (v: string | Date) => formatDay(v, text.locale);
  const phones = [company.phone, company.phone2]
    .filter((p): p is string => !!p)
    .map(formatPhone)
    .join(', ');
  const headOffice = [company.address, company.city].filter(Boolean).join(', ');

  const contactRows = [
    [text.contact.phone, phones],
    [text.contact.email, company.email],
    [text.contact.website, company.website],
    [text.contact.headOffice, headOffice],
    [text.contact.branchOffice, company.branchAddress],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `<p><b>${esc(label)}:</b> ${esc(value)}</p>`)
    .join('');

  const logo = images.logo
    ? `<img class="logo" src="${images.logo}" alt="">`
    : `<p class="logo-name">${esc(company.name)}</p>`;

  // ---------- Cover page ----------
  const coverPicture = images.cover
    ? `<img src="${images.cover}" alt="">`
    : `<div class="panels"></div>`; // drawn solar panels when no photo was uploaded
  const cover = company.showCoverPage
    ? `
<section class="cover">
  <div class="cover-top">${logo}</div>
  <div class="cover-art">
    <div class="shape-left"></div>
    <div class="shape-right"></div>
    <div class="picture">${coverPicture}</div>
  </div>
  <div class="chevrons"><span></span><span></span><span></span></div>
  <div class="cover-title">
    <p class="small">${esc(text.cover.titleSmall)} <span class="rule"></span></p>
    <p class="big">${esc(text.cover.titleBig)}</p>
    <span class="bar"></span>
    <p class="for">${esc(q.customerName)}</p>
    ${q.systemSizeKw ? `<p class="system">${esc(fill(text.cover.system, { size: q.systemSizeKw }))}</p>` : ''}
  </div>
  <footer class="cover-footer">
    <div class="stripe"></div>
    <div class="contact"><p class="company">${esc(company.name)}</p>${contactRows}</div>
  </footer>
</section>`
    : '';

  // ---------- Quotation page ----------
  const info = (label: string, value: string | null) =>
    `<div class="info-row"><span>${esc(label)}</span><span>${lines(value)}</span></div>`;
  const left = [
    info(text.info.status, text.statuses[q.status]),
    info(text.info.customer, q.customerName),
    info(
      text.info.phone,
      q.customerPhone ? formatPhone(q.customerPhone) : null,
    ),
    info(text.info.email, q.customerEmail),
    info(text.info.billAddress, q.customerAddress),
    info(text.info.memo, q.notes),
  ].join('');
  const right = [
    info(text.info.issueDate, day(q.issueDate)),
    info(text.info.validUntil, day(q.validUntil)),
    info(text.info.number, q.reference),
    info(text.info.project, q.projectName),
    info(
      text.info.systemSize,
      q.systemSizeKw ? fill(text.kw, { size: q.systemSizeKw }) : null,
    ),
    info(text.info.discount, money(q.discount)),
  ].join('');

  const rows = q.items
    .map(
      (item, i) => `
<tr>
  <td class="c">${i + 1}</td>
  <td class="c nowrap">${esc(item.code)}</td>
  <td>${lines(item.description)}</td>
  <td>${lines(item.memo)}</td>
  <td class="c">${esc(text.units[item.unit])}</td>
  <td class="n">${money(item.quantity)}</td>
  <td class="n">${money(item.unitPrice)}</td>
  <td class="n">${money(item.lineTotal)}</td>
</tr>`,
    )
    .join('');

  const hasTax = Number(q.taxPercent) > 0;
  const totals = [
    [text.totals.subtotal, money(q.subtotal), ''],
    [text.totals.discount, money(q.discount), ''],
    [
      hasTax
        ? fill(text.totals.tax, { percent: money(q.taxPercent) })
        : text.totals.taxNone,
      money(q.taxAmount),
      '',
    ],
    [text.totals.total, fill(text.money, { amount: money(q.total) }), 'grand'],
  ]
    .map(
      ([label, value, cls]) =>
        `<tr class="${cls}"><td>${esc(label)}</td><td>${esc(value)}</td></tr>`,
    )
    .join('');

  const stamp = images.stamp
    ? `<img class="stamp" src="${images.stamp}" alt="">`
    : '';

  const body = `
<table class="frame">
  <thead><tr><td><div class="head-space"></div></td></tr></thead>
  <tfoot><tr><td><div class="foot-space"></div></td></tr></tfoot>
  <tbody><tr><td>
    <div class="content">
      <h1 class="title">${esc(text.title)}</h1>
      <div class="info">
        <div>${left}</div>
        <div>${right}</div>
      </div>
      <table class="items">
        <thead><tr>
          <th>${esc(text.table.seq)}</th><th>${esc(text.table.item)}</th>
          <th class="wide">${esc(text.table.description)}</th><th>${esc(text.table.memo)}</th>
          <th>${esc(text.table.unit)}</th><th>${esc(text.table.quantity)}</th>
          <th>${esc(text.table.price)}</th><th>${esc(text.table.amount)}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="7">${esc(text.table.total)}</td><td class="n">${money(q.subtotal)}</td></tr></tfoot>
      </table>
      <table class="totals">${totals}</table>
      <div class="signatures">
        <div>${stamp}<div class="line"></div><p><b>${esc(text.signatures.company)}</b></p><p>${esc(company.name)}</p></div>
        <div><div class="line"></div><p><b>${esc(text.signatures.customer)}</b></p><p>${esc(q.customerName)}</p></div>
      </div>
      ${q.terms ? `<div class="terms"><h2>${esc(text.terms)}</h2><p>${lines(q.terms)}</p></div>` : ''}
    </div>
  </td></tr></tbody>
</table>`;

  // Repeated on every quotation page (position: fixed), hidden on the cover.
  const pageHeader = `
<header class="page-header">
  <div class="brand">${logo}</div>
  <div class="dark"><span>${esc(q.reference)}</span></div>
</header>`;
  const pageFooter = `
<footer class="page-footer">
  <div class="stripe"></div>
  <div class="bar">
    <span><b>${esc(text.footer.createdBy)}:</b> ${esc(q.createdBy)}</span>
    <span><b>${esc(text.footer.createdDate)}:</b> ${esc(day(q.createdAt))}</span>
  </div>
</footer>`;

  const draft =
    q.status === 'DRAFT'
      ? `<div class="draft">${esc(text.draftMark)}</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="${esc(text.locale.slice(0, 2))}" dir="${text.direction}">
<head>
<meta charset="utf-8">
<title>${esc(q.reference)}</title>
<style>${css(theme)}</style>
</head>
<body>
${pageHeader}${pageFooter}${draft}
${cover}
${body}
</body>
</html>`;
}

/** White text on dark colours, near-black on light ones (any company colour stays readable). */
export function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness < 150 ? '#ffffff' : '#1f2328';
}

function css(theme: QuotationTheme): string {
  const { primary, secondary, dark } = theme;
  const onPrimary = textOn(primary);
  return `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 210mm; }
body {
  font-family: Arial, Helvetica, "Liberation Sans", sans-serif;
  font-size: 9.5pt; color: #1f2328; line-height: 1.35;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
img { display: block; }
.logo { max-height: 22mm; max-width: 80mm; object-fit: contain; }
.logo-name { font-size: 18pt; font-weight: 700; color: ${dark}; }

/* ----- Cover ----- */
.cover {
  position: relative; z-index: 10; height: 297mm; overflow: hidden;
  background: #fff; page-break-after: always; break-after: page;
}
.cover-top { position: absolute; top: 14mm; left: 18mm; }
.cover-art { position: absolute; top: 48mm; left: 0; right: 0; height: 115mm; }
.shape-left {
  position: absolute; left: 6mm; top: -6mm; width: 95mm; height: 128mm; background: ${primary};
  clip-path: polygon(0 0, 55% 0, 100% 100%, 0 100%);
}
.shape-right {
  position: absolute; right: 0; top: -30mm; width: 70mm; height: 120mm;
  background: linear-gradient(135deg, ${dark} 0 22%, ${primary} 22% 100%);
  clip-path: polygon(30% 0, 75% 0, 100% 40%, 100% 85%);
}
.picture {
  position: absolute; left: 30mm; right: 0; top: 4mm; bottom: 4mm; overflow: hidden;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 22% 100%);
}
.picture img { width: 100%; height: 100%; object-fit: cover; }
.panels {
  width: 100%; height: 100%;
  background:
    repeating-linear-gradient(90deg, transparent 0 15mm, rgba(255,255,255,.75) 15mm 15.6mm),
    repeating-linear-gradient(0deg, transparent 0 9mm, rgba(255,255,255,.75) 9mm 9.6mm),
    linear-gradient(160deg, #9fd0f3 0%, #2c5f9e 35%, #0f2b55 100%);
  transform: skewY(-6deg) scale(1.2);
}
.chevrons { position: absolute; right: -20mm; top: 170mm; width: 130mm; height: 110mm; }
.chevrons span {
  position: absolute; width: 70mm; height: 70mm; border: 14mm solid ${alpha(primary, 0.14)};
  border-left: 0; border-bottom: 0; transform: rotate(-45deg);
}
.chevrons span:nth-child(1) { left: 0; top: 10mm; }
.chevrons span:nth-child(2) { left: 30mm; top: 10mm; }
.chevrons span:nth-child(3) { left: 60mm; top: 10mm; }
.cover-title { position: absolute; left: 26mm; top: 182mm; }
.cover-title .small { font-size: 26pt; letter-spacing: 1px; text-transform: uppercase; display: flex; align-items: center; gap: 6mm; }
.cover-title .rule { display: inline-block; width: 30mm; height: 0.6mm; background: ${primary}; }
.cover-title .big { font-size: 46pt; font-weight: 800; color: ${primary}; text-transform: uppercase; line-height: 1; }
.cover-title .bar { display: block; width: 22mm; height: 2mm; background: ${primary}; margin: 6mm 0 5mm; }
.cover-title .for { font-size: 16pt; font-weight: 700; }
.cover-title .system { font-size: 11pt; color: #555; margin-top: 1mm; }
.cover-footer { position: absolute; left: 6mm; right: 6mm; bottom: 8mm; }
.stripe { height: 2.4mm; background: ${secondary}; }
.cover-footer .contact { background: ${primary}; color: ${onPrimary}; padding: 3mm 5mm 4mm; font-family: Georgia, "Times New Roman", serif; font-size: 9.5pt; }
.cover-footer .contact p { margin-top: 1.4mm; }
.cover-footer .company { font-weight: 700; text-transform: uppercase; }

/* ----- Header and footer on every quotation page ----- */
.page-header {
  position: fixed; top: 0; left: 0; right: 0; height: 30mm; display: flex; z-index: 1;
}
.page-header .brand {
  flex: 1; background: ${primary}; color: ${onPrimary}; padding: 6mm 0 0 24mm;
  clip-path: polygon(0 0, 100% 0, 92% 100%, 0 100%);
}
.page-header .brand { padding-right: 16mm; min-width: 0; }
.page-header .brand .logo { max-height: 18mm; max-width: 70mm; }
.page-header .brand .logo-name { color: ${onPrimary}; font-size: 13pt; line-height: 1.2; max-height: 18mm; overflow: hidden; }
.page-header .dark {
  width: 85mm; margin-left: -12mm; background: ${dark}; color: #fff;
  display: flex; align-items: center; justify-content: flex-end; padding-right: 8mm;
  font-weight: 700; font-size: 11pt;
  clip-path: polygon(14% 0, 100% 0, 100% 100%, 0 100%);
}
.page-footer { position: fixed; bottom: 0; left: 6mm; right: 6mm; height: 16mm; z-index: 1; }
.page-footer .bar {
  background: ${primary}; color: ${onPrimary}; height: 13.6mm; display: flex; justify-content: space-between;
  align-items: center; padding: 0 5mm;
}
.frame { width: 100%; border-collapse: collapse; }
.head-space { height: 36mm; }
.foot-space { height: 22mm; }
.content { padding: 0 8mm; }

.draft {
  position: fixed; top: 45%; left: 0; right: 0; text-align: center; z-index: 0;
  font-size: 110pt; font-weight: 800; color: rgba(0,0,0,.05); transform: rotate(-30deg);
  text-transform: uppercase;
}

/* ----- Quotation body ----- */
.title {
  border: 0.4mm solid #222; text-align: center; font-size: 20pt; padding: 1.5mm 0; margin-bottom: 4mm;
}
.info { display: flex; gap: 10mm; margin-bottom: 4mm; }
.info > div { flex: 1; }
.info-row { display: flex; gap: 3mm; padding: 1mm 0; }
.info-row span:first-child { width: 30mm; flex-shrink: 0; font-weight: 700; }
.items { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
.items th {
  background: ${alpha(primary, 0.25)}; border: 0.25mm solid #333; padding: 2mm 1.5mm; font-weight: 700;
}
.items td { border: 0.25mm solid #555; padding: 1.8mm 1.5mm; vertical-align: middle; }
.items tr { break-inside: avoid; page-break-inside: avoid; }
.items .wide { width: 38%; }
.items .c { text-align: center; }
.items .n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.items .nowrap { white-space: nowrap; }
.items tfoot td { border: 0; border-top: 0.4mm solid #222; font-weight: 700; padding-top: 2.5mm; }
.items tfoot td:first-child { text-align: center; font-size: 11pt; }
.totals {
  margin: 6mm 0 0 auto; border-collapse: collapse; width: 85mm;
  break-inside: avoid; page-break-inside: avoid;
}
.totals td { border: 0.25mm solid #333; padding: 2mm 3mm; }
.totals td:first-child { text-align: center; }
.totals td:last-child { text-align: right; font-weight: 700; white-space: nowrap; }
.totals .grand td { background: ${primary}; color: ${onPrimary}; font-size: 10.5pt; }
.signatures {
  display: flex; justify-content: space-between; gap: 20mm; margin-top: 16mm;
  break-inside: avoid; page-break-inside: avoid;
}
.signatures > div { width: 75mm; display: flex; flex-direction: column; justify-content: flex-end; }
.signatures .stamp { max-height: 24mm; max-width: 50mm; object-fit: contain; margin-bottom: -4mm; }
.signatures .line { border-top: 0.4mm solid #222; margin-bottom: 2mm; }
.terms { margin-top: 8mm; break-inside: avoid; page-break-inside: avoid; }
.terms h2 { font-size: 11pt; margin-bottom: 1.5mm; }
.terms p { font-size: 8.5pt; }
`;
}
