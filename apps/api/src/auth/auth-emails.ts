import {
  APP_NAME,
  button,
  codeBox,
  divider,
  emailLayout,
  greeting,
  note,
  paragraph,
} from '../mail/email-layout.js';
import type { MailMessage } from '../mail/mail.service.js';

// The words of the auth emails, kept apart from the logic and the design.
// Each email also has a plain-text version, for programs that show no HTML.

/** One email, two ways: the link for later, the code for right now. */
export function verificationEmail(mail: {
  to: string;
  name: string;
  link: string;
  linkHours: number;
  code: string;
  codeMinutes: number;
}): MailMessage {
  const { to, name, link, code } = mail;
  const intro = `Confirm that this email address is yours to start using ${APP_NAME}. You will need your password.`;
  const linkValidity = `The link works for ${mail.linkHours} hours.`;
  const orCode = `Still have the ${APP_NAME} page open? Enter this code there instead. It works for ${mail.codeMinutes} minutes.`;
  const later = `If both have expired, sign in to ${APP_NAME} and we will send you a new email.`;
  const advice = `${APP_NAME} will never ask for this link or code by phone, message or email. If you did not sign up, ignore this email and nothing will happen.`;
  const reason = `You received this because ${to} was used to sign up or sign in to ${APP_NAME}.`;

  return {
    to,
    subject: `Confirm your email for ${APP_NAME}`,
    text: plainText([
      greeting(name),
      intro,
      `Confirm my email:\n${link}`,
      linkValidity,
      orCode,
      code,
      later,
      `Keep this email private. ${advice}`,
      reason,
    ]),
    html: emailLayout({
      preview: `One last step to start using ${APP_NAME}.`,
      heading: 'Confirm your email address',
      body: [
        paragraph(greeting(name)),
        paragraph(intro),
        button('Confirm my email', link),
        paragraph(linkValidity),
        divider(),
        paragraph(orCode),
        codeBox(code),
        paragraph(later),
        note('Keep this email private', advice),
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
