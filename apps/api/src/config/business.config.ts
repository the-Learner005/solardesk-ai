// Business rules the API follows. Change them here, not in the services.
// The web app has the same limits in apps/web/src/config/app-config.ts.

export const businessConfig = {
  /** Rows per page in every list. */
  pageSize: 20,

  phone: {
    /** A number typed with one leading 0 belongs to this country. */
    defaultCountryCode: '+92',
  },

  quotation: {
    /** Most lines on one quotation. */
    maxItems: 100,
    /** Longest text of one line (product descriptions can be long). */
    itemDescriptionLength: 1000,
    itemMemoLength: 300,
  },

  /** Company images. The web app shrinks them before upload; this is the hard limit. */
  images: {
    maxBytes: 2 * 1024 * 1024,
  },

  pdf: {
    /** Language of the words printed on quotations (src/quotations/pdf/text). */
    language: 'en',
    /** Give up on one PDF after this long. */
    timeoutMs: 30_000,
  },

  /** Whole digits and decimals each money or amount field accepts. */
  numbers: {
    price: { digits: 8, decimals: 2 },
    quantity: { digits: 5, decimals: 2 },
    discount: { digits: 12, decimals: 2 },
    systemSizeKw: { digits: 5, decimals: 2 },
  },
} as const;

/** A positive or zero number as text, within the size given. */
export function decimalPattern(
  rule: { digits: number; decimals: number },
  { aboveZero = false } = {},
): RegExp {
  const body = `\\d{1,${rule.digits}}(\\.\\d{1,${rule.decimals}})?`;
  return new RegExp(aboveZero ? `^(?!0+(\\.0+)?$)${body}$` : `^${body}$`);
}
