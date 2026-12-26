// Exact money for the live preview while typing. Amounts are counted in whole
// paisa, so 0.1 + 0.2 is 0.3. The API calculates everything again when saving.

import { locale, t } from '@/i18n'

/** "27700.5" -> 2770050n, or null when it is not a number with 0-2 decimals. */
function hundredths(text: string): bigint | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text)
  if (!match) return null
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'))
}

/** Divides and rounds half up, like the API. */
const divide = (value: bigint, by: bigint) => (value + by / 2n) / by

function toText(value: bigint): string {
  const sign = value < 0n ? '-' : ''
  const abs = value < 0n ? -value : value
  return `${sign}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`
}

export function lineTotal(quantity: string, unitPrice: string): string | null {
  const q = hundredths(quantity)
  const p = hundredths(unitPrice)
  return q === null || p === null ? null : toText(divide(q * p, 100n))
}

export function previewTotals(
  lines: { quantity: string; unitPrice: string }[],
  discountText: string,
  taxPercentText: string,
) {
  let subtotal = 0n
  for (const line of lines) {
    subtotal += hundredths(lineTotal(line.quantity, line.unitPrice) ?? '0') ?? 0n
  }
  const discount = hundredths(discountText) ?? 0n
  const taxPercent = hundredths(taxPercentText) ?? 0n
  const afterDiscount = subtotal - discount
  const tax = afterDiscount > 0n ? divide(afterDiscount * taxPercent, 10_000n) : 0n
  return {
    subtotal: toText(subtotal),
    taxAmount: toText(tax),
    total: toText(afterDiscount + tax),
    discountTooBig: discount > subtotal,
  }
}

const GROUPS = new Intl.NumberFormat(locale)
const POINT = GROUPS.formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.'

/** "443200" -> "443,200" in the chosen language; paisa only when there are any. */
export function formatNumber(text: string): string {
  const [whole, decimals = ''] = text.split('.')
  // BigInt: exact even for amounts too large for ordinary numbers.
  const grouped = GROUPS.format(BigInt(whole || '0'))
  return /[1-9]/.test(decimals) ? `${grouped}${POINT}${decimals.padEnd(2, '0')}` : grouped
}

export function formatMoney(text: string): string {
  return t('common.money', { amount: formatNumber(text) })
}
