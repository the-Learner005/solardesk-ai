// The email that carries a quotation PDF to the client. It comes from the
// company (its name, its colours, replies go to its email), not from Solar Pilot.

import type { QuotationTheme } from '../../config/quotation-themes.js';
import type { MailMessage } from '../../mail/mail.service.js';
import {
  esc,
  formatAmount,
  formatDay,
  formatPhone,
  textOn,
} from './quotation-html.js';
import { fill, type PdfText } from './text/index.js';

export function quotationEmail(input: {
  text: PdfText;
  theme: QuotationTheme;
  company: {
    name: string;
    email: string | null;
    phone: string | null;
    website: string | null;
  };
  quotation: { reference: string; total: string; validUntil: string };
  to: string;
  message: string;
  pdf: Buffer;
  fileName: string;
}): MailMessage {
  const { text, theme, company, quotation: q } = input;
  const total = fill(text.money, {
    amount: formatAmount(q.total, text.locale),
  });
  const summary = [
    fill(text.email.total, { amount: total }),
    fill(text.email.validUntil, { date: formatDay(q.validUntil, text.locale) }),
  ];
  const contact = [
    company.phone ? formatPhone(company.phone) : null,
    company.email,
    company.website,
  ].filter((part): part is string => !!part);
  const paragraphs = input.message
    .split(/\n{2,}/)
    .map(
      (part) =>
        `<p style="margin:0 0 14px">${esc(part).replace(/\n/g, '<br>')}</p>`,
    )
    .join('');

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f5f7">
<div style="display:none;max-height:0;overflow:hidden">${esc(fill(text.email.preview, { reference: q.reference }))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;font:15px/1.55 Arial,Helvetica,sans-serif;color:#1f2328">
  <tr><td style="background:${theme.primary};color:${textOn(theme.primary)};padding:18px 24px;font-size:19px;font-weight:700">${esc(company.name)}</td></tr>
  <tr><td style="height:4px;background:${theme.secondary};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="padding:24px">
    ${paragraphs}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;border:1px solid #dde1e6;border-radius:8px">
      <tr><td style="padding:12px 16px">
        <div style="font-weight:700">${esc(q.reference)}</div>
        ${summary.map((line) => `<div>${esc(line)}</div>`).join('')}
      </td></tr>
    </table>
    <p style="margin:0;color:#5b6470;font-size:13px">${esc(text.email.attached)}</p>
  </td></tr>
  <tr><td style="padding:14px 24px;border-top:1px solid #eceef1;color:#5b6470;font-size:13px">
    <b style="color:#1f2328">${esc(company.name)}</b>${contact.length ? `<br>${contact.map(esc).join(' · ')}` : ''}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  return {
    to: input.to,
    subject: fill(text.email.subject, {
      reference: q.reference,
      company: company.name,
    }),
    text: [
      input.message,
      '',
      q.reference,
      ...summary,
      '',
      company.name,
      ...contact,
    ].join('\n'),
    html,
    attachments: [
      {
        filename: input.fileName,
        content: input.pdf,
        contentType: 'application/pdf',
      },
    ],
    replyTo: company.email ?? undefined,
    fromName: company.name,
    usesLayout: false,
  };
}
