/** The product name people see in emails. */
export const APP_NAME = 'Solar Pilot';

/** Connects the header picture in the HTML to the attached file. */
export const HEADER_IMAGE_ID = 'header@solar-pilot';

const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export interface EmailContent {
  /** The grey line an inbox shows next to the subject. Never put a secret here. */
  preview: string;
  heading: string;
  /** Ready HTML, built from paragraph(), codeBox(), button() and note(). */
  body: string;
  /** Why the person received this email. */
  reason: string;
}

/**
 * The branded frame around every email. Email programs understand only old
 * HTML, so this uses tables and inline styles, with no web fonts or scripts.
 */
export function emailLayout(content: EmailContent): string {
  // Invisible filler, so inboxes do not add the code to the preview line.
  const filler = '&#847;&zwnj;&nbsp;'.repeat(80);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f6fb;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(content.preview)}${filler}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f6fb">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
    <tr><td bgcolor="#0d1a2b" style="background:#0d1a2b;font-size:0;line-height:0">
      <img src="cid:${HEADER_IMAGE_ID}" width="600" alt="${APP_NAME}" style="display:block;width:100%;height:auto;border:0;color:#ffffff;font:600 24px/90px ${FONT};text-align:center">
    </td></tr>
    <tr><td style="height:4px;background:#ffb42e;font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td style="padding:34px 32px 30px;font:400 16px/1.6 ${FONT};color:#142033">
      <h1 style="margin:0 0 18px;font:600 24px/1.3 ${FONT};color:#142033">${escapeHtml(content.heading)}</h1>
      ${content.body}
    </td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
    <tr><td align="center" style="padding:22px 32px;font:400 13px/1.6 ${FONT};color:#536177">
      ${escapeHtml(content.reason)}<br>
      This is an automatic message, so replies are not read.<br><br>
      <strong style="color:#142033">${APP_NAME}</strong><br>
      Run your solar business from one place
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

/** A normal paragraph. The text is escaped. */
export function paragraph(text: string): string {
  return `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`;
}

/** A large code that is easy to read and copy. */
export function codeBox(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
<tr><td align="center" bgcolor="#f3f6fb" style="background:#f3f6fb;border:1px solid #dce1ee;border-radius:12px;padding:20px 8px 20px 18px;font:700 36px/1.2 Consolas,Menlo,'Courier New',monospace;letter-spacing:10px;color:#142033">${escapeHtml(code)}</td></tr>
</table>`;
}

/** The main button, with the address below it for programs that block buttons. */
export function button(label: string, url: string): string {
  const href = escapeHtml(url);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0">
<tr><td bgcolor="#ffb42e" style="background:#ffb42e;border-radius:10px"><a href="${href}" style="display:inline-block;padding:14px 28px;font:600 16px/1.2 ${FONT};color:#142033;text-decoration:none">${escapeHtml(label)}</a></td></tr>
</table>
<p style="margin:0 0 20px;font-size:13px;color:#536177">If the button does not work, copy this address into your browser:<br><a href="${href}" style="color:#1a5f96;word-break:break-all">${href}</a></p>`;
}

/** A thin line between two parts of an email. */
export function divider(): string {
  return '<div style="border-top:1px solid #dce1ee;margin:24px 0;font-size:0;line-height:0">&nbsp;</div>';
}

/** The security advice at the end of an email. */
export function note(title: string, text: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px">
<tr><td style="border-top:1px solid #dce1ee;padding-top:20px;font-size:14px;line-height:1.6;color:#536177"><strong style="color:#142033">${escapeHtml(title)}</strong><br>${escapeHtml(text)}</td></tr>
</table>`;
}

/**
 * The greeting. Anyone can type any name, and any email address, when signing
 * up. A "name" such as "Win a prize at evil.com" would turn our email into
 * theirs, so names that look like a link or a message are left out.
 */
export function greeting(name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim();
  const looksUnsafe =
    clean.length > 50 || /[/\\:@<>]|www|\p{L}\.\p{L}{2}/iu.test(clean);
  return clean === '' || looksUnsafe ? 'Hello,' : `Hello ${clean},`;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
