import {
  APP_NAME,
  button,
  codeBox,
  emailLayout,
  greeting,
  note,
  paragraph,
} from '../mail/email-layout.js';
import type { MailMessage } from '../mail/mail.service.js';

// The words of the auth emails, kept apart from the logic and the design.
// Each email also has a plain-text version, for programs that show no HTML.

export function verificationCodeEmail(
  to: string,
  name: string,
  code: string,
  minutesValid: number,
): MailMessage {
  const intro = `Enter this code in ${APP_NAME} to confirm that this email address is yours.`;
  const validity = `The code works once, for ${minutesValid} minutes.`;
  const advice = `${APP_NAME} will never ask for it by phone, message or email. If you did not request it, ignore this email: nobody can open the account without the code.`;
  const reason = `You received this because ${to} was used to sign up or sign in to ${APP_NAME}.`;

  return {
    to,
    subject: `Your ${APP_NAME} verification code`,
    text: plainText([
      greeting(name),
      intro,
      code,
      validity,
      `Keep this code private. ${advice}`,
      reason,
    ]),
    html: emailLayout({
      preview: `Confirm your email address. ${validity}`,
      heading: 'Confirm your email address',
      body: [
        paragraph(greeting(name)),
        paragraph(intro),
        codeBox(code),
        paragraph(validity),
        note('Keep this code private', advice),
      ].join('\n'),
      reason,
    }),
  };
}

export function passwordResetEmail(
  to: string,
  name: string,
  link: string,
  minutesValid: number,
): MailMessage {
  const intro = `We received a request to reset the password of your ${APP_NAME} account.`;
  const validity = `The link works once, for ${minutesValid} minutes. When you save a new password, all your other devices are signed out.`;
  const advice =
    'You can ignore this email. Your password stays the same. Do not forward this email: the link opens your account.';
  const reason = `You received this because someone asked to reset the password for ${to}.`;

  return {
    to,
    subject: `Reset your ${APP_NAME} password`,
    text: plainText([
      greeting(name),
      intro,
      `Choose a new password here:\n${link}`,
      validity,
      `Did not ask for this? ${advice}`,
      reason,
    ]),
    html: emailLayout({
      preview: `Choose a new password. The link works for ${minutesValid} minutes.`,
      heading: 'Reset your password',
      body: [
        paragraph(greeting(name)),
        paragraph(intro),
        button('Choose a new password', link),
        paragraph(validity),
        note('Did not ask for this?', advice),
      ].join('\n'),
      reason,
    }),
  };
}

function plainText(parts: string[]): string {
  return [...parts, `${APP_NAME}\nRun your solar business from one place`].join(
    '\n\n',
  );
}
