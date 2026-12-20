import type { MailMessage } from '../mail/mail.service.js';

/** The product name people see in emails. */
const APP_NAME = 'Solar Pilot';

// The words of the auth emails, kept apart from the logic.
// Names come from users, so they are escaped before going into HTML.

export function verificationCodeEmail(
  to: string,
  name: string,
  code: string,
  minutesValid: number,
): MailMessage {
  return {
    to,
    subject: `${code} is your ${APP_NAME} code`,
    text: [
      `Hi ${name},`,
      '',
      `Your ${APP_NAME} verification code is: ${code}`,
      '',
      `It works for ${minutesValid} minutes. If you did not sign up, ignore this email.`,
    ].join('\n'),
    html: layout(`
      <p>Hi ${escapeHtml(name)},</p>
      <p>Your ${APP_NAME} verification code is:</p>
      <p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:18px 0">${code}</p>
      <p style="color:#5b6475">It works for ${minutesValid} minutes. If you did not sign up, ignore this email.</p>
    `),
  };
}

export function passwordResetEmail(
  to: string,
  name: string,
  link: string,
  minutesValid: number,
): MailMessage {
  return {
    to,
    subject: `Reset your ${APP_NAME} password`,
    text: [
      `Hi ${name},`,
      '',
      'Open this link to choose a new password:',
      link,
      '',
      `The link works once, for ${minutesValid} minutes. If you did not ask for this, ignore this email; your password stays the same.`,
    ].join('\n'),
    html: layout(`
      <p>Hi ${escapeHtml(name)},</p>
      <p>Click the button to choose a new password.</p>
      <p style="margin:22px 0">
        <a href="${escapeHtml(link)}" style="background:#f5b400;color:#101312;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">Choose a new password</a>
      </p>
      <p style="color:#5b6475">The link works once, for ${minutesValid} minutes. If you did not ask for this, ignore this email; your password stays the same.</p>
    `),
  };
}

function layout(body: string): string {
  return `<div style="font-family:system-ui,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.5;color:#1d2433;max-width:480px">
    <p style="font-weight:700;font-size:17px">${APP_NAME}</p>
    ${body}
  </div>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
