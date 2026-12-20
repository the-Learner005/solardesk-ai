import { passwordResetEmail, verificationCodeEmail } from './auth-emails.js';

const TO = 'anosh@example.test';
const LINK = 'https://app.example.test/reset-password#token=abc';

describe('auth emails', () => {
  it('keeps the code out of the subject and the preview line', () => {
    const mail = verificationCodeEmail(TO, 'Anosh', '042917', 15);
    expect(mail.subject).not.toContain('042917');
    expect(mail.html.split('<table')[0]).not.toContain('042917');
    expect(mail.html).toContain('042917');
    expect(mail.text).toContain('042917');
  });

  it('puts the link in both versions of the reset email', () => {
    const mail = passwordResetEmail(TO, 'Anosh', LINK, 30);
    expect(mail.html).toContain(`href="${LINK}"`);
    expect(mail.text).toContain(LINK);
    expect(mail.subject).not.toContain('token');
  });

  it('greets people by name', () => {
    for (const name of ['Anosh', 'Dr. Ali Khan', "Sara O'Neil", 'عائشہ']) {
      expect(verificationCodeEmail(TO, name, '1', 15).text).toContain(
        `Hello ${name},`,
      );
    }
  });

  it('leaves out names that carry a link, a message or HTML', () => {
    for (const name of [
      'Win at evil.com',
      'https://evil.test',
      '<img src=x>',
      'x'.repeat(51),
    ]) {
      const mail = verificationCodeEmail(TO, name, '1', 15);
      expect(mail.text).toMatch(/^Hello,/);
      expect(mail.html).not.toContain(name);
    }
  });
});
