import { Transform } from 'class-transformer';
import { normalizePhone } from './phone.js';

/** Trims surrounding spaces from a string input. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Trims, and turns line breaks and double spaces into one space. */
export const SingleLine = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value,
  );

/** Trims and lowercases an email, so "Anosh@X.com " and "anosh@x.com" match. */
export const NormalizeEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

/** Trims a string; an empty one becomes null ("not given"). */
export const EmptyToNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

/** One phone format (see phone.ts); an empty one becomes null. */
export const NormalizePhone = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizePhone(value) || null : value,
  );
