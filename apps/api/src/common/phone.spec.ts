import { normalizePhone } from './phone.js';

describe('normalizePhone', () => {
  it.each([
    ['0300-1234567', '+923001234567'],
    ['+92 300 1234567', '+923001234567'],
    ['0092 (300) 123.4567', '+923001234567'],
    ['+44 20 7946 0000', '+442079460000'],
  ])('%s becomes %s', (typed, stored) => {
    expect(normalizePhone(typed)).toBe(stored);
  });
});
