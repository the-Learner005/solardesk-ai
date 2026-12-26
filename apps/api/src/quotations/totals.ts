import { Prisma } from '../generated/prisma/client.js';

// Decimal, never ordinary JavaScript numbers: 0.1 + 0.2 must be exactly 0.3.
const { Decimal } = Prisma;
type Decimal = Prisma.Decimal;

const money = (value: Decimal) =>
  value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

export interface Totals {
  lineTotals: Decimal[];
  subtotal: Decimal;
  discount: Decimal;
  taxPercent: Decimal;
  taxAmount: Decimal;
  total: Decimal;
}

/**
 * line total = quantity x price
 * subtotal   = all lines
 * tax        = a percentage of (subtotal - discount)
 * total      = subtotal - discount + tax
 */
export function calculateTotals(
  lines: { quantity: string; unitPrice: string }[],
  discountText: string,
  taxPercentText: string,
): Totals {
  const lineTotals = lines.map((line) =>
    money(new Decimal(line.quantity).mul(line.unitPrice)),
  );
  const subtotal = lineTotals.reduce(
    (sum, line) => sum.add(line),
    new Decimal(0),
  );
  const discount = new Decimal(discountText);
  const taxPercent = new Decimal(taxPercentText);
  const afterDiscount = subtotal.sub(discount);
  const taxAmount = money(afterDiscount.mul(taxPercent).div(100));
  return {
    lineTotals,
    subtotal,
    discount,
    taxPercent,
    taxAmount,
    total: afterDiscount.add(taxAmount),
  };
}
