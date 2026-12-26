/** +923001234567, or a local number we could not complete. */
export const PHONE = /^\+?\d{7,15}$/;

import { businessConfig } from '../config/business.config.js';

/**
 * One format for every phone number, so "0300-123 4567" and "+92 300 1234567"
 * are recognised as the same. A single leading 0 means the default country
 * (config/business.config.ts).
 */
export function normalizePhone(value: string): string {
  return value
    .replace(/[\s().-]/g, '')
    .replace(/^00/, '+')
    .replace(/^0/, businessConfig.phone.defaultCountryCode);
}
