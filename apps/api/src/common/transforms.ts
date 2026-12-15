import { Transform } from 'class-transformer';

/** Trims surrounding spaces from a string input. */
export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

/** Trims and lowercases an email, so "Anosh@X.com " and "anosh@x.com" match. */
export const NormalizeEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
