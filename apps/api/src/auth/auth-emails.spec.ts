import { passwordResetEmail, verificationEmail } from './auth-emails.js';

const TO = 'anosh@example.test';
const CONFIRM_LINK =
  'https://app.example.test/confirm-email#token=abc&email=anosh%40example.test';
const LINK = 'https://app.example.test/reset-password#token=abc';

function confirmEmail(name: string, code = '042917') {
  return verificationEmail({
    to: TO,
    name,
    link: CONFIRM_LINK,
    linkHours: 24,
    code,
    codeMinutes: 15,
  });
}

describe('auth emails', () => {
  it('keeps the code out of the subject and the preview line', () => {
    const mail = confirmEmail('Anosh');
    expect(mail.subject).not.toContain('042917');
    expect(mail.html.split('<table')[0]).not.toContain('042917');
    expect(mail.html).toContain('042917');
    expect(mail.text).toContain('042917');
  });

  it('offers both the link and the code to confirm an email', () => {
    const mail = confirmEmail('Anosh');
    expect(mail.text).toContain(CONFIRM_LINK);
    expect(mail.html).toContain(`href="${CONFIRM_LINK.replace('&', '&amp;')}"`);
  });

  it('puts the link in both versions of the reset email', () => {
    const mail = passwordResetEmail(TO, 'Anosh', LINK, 30);
    expect(mail.html).toContain(`href="${LINK}"`);
    expect(mail.text).toContain(LINK);
    expect(mail.subject).not.toContain('token');
  });

  it('greets people by name', () => {
    for (const name of ['Anosh', 'Dr. Ali Khan', "Sara O'Neil", 'عائشہ']) {
      expect(confirmEmail(name).text).toContain(`Hello ${name},`);
    }
  });

  it('leaves out names that carry a link, a message or HTML', () => {
    for (const name of [
      'Win at evil.com',
      'https://evil.test',
      '<img src=x>',
      'x'.repeat(51),
    ]) {
      const mail = confirmEmail(name);
      expect(mail.text).toMatch(/^Hello,/);
      expect(mail.html).not.toContain(name);
    }
  });
});
