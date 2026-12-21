// What number and phone fields accept while typing. The API checks again.

export interface NumberRule {
  /** Most digits before the decimal point. */
  digits: number
  /** Most digits after it; 0 = whole numbers only. */
  decimals: number
  max?: number
}

/** Urdu (۱۲۳) and Arabic (١٢٣) digits become 123, so any phone keyboard works. */
export function westernDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
}

/** "Rs 27,700.505" -> "27700.50": digits and one point, within the rule's size. */
export function cleanNumberInput(text: string, rule: NumberRule): string {
  const [whole = '', ...rest] = westernDigits(text)
    .replace(/[٫]/g, '.') // the Arabic decimal point
    .replace(/[^\d.]/g, '')
    .split('.')
  const kept = whole.slice(0, rule.digits)
  if (rule.decimals === 0 || rest.length === 0) return kept
  return `${kept}.${rest.join('').slice(0, rule.decimals)}`
}

export function cleanPhoneInput(text: string): string {
  return westernDigits(text).replace(/[^\d+\-\s()]/g, '')
}
