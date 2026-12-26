import { calculateTotals } from './totals.js';

describe('calculateTotals', () => {
  it('adds lines, takes off the discount, then adds tax', () => {
    const totals = calculateTotals(
      [
        { quantity: '16', unitPrice: '27700' },
        { quantity: '1', unitPrice: '335000' },
      ],
      '8200',
      '10',
    );
    expect(totals.lineTotals.map(String)).toEqual(['443200', '335000']);
    expect(String(totals.subtotal)).toBe('778200');
    expect(String(totals.taxAmount)).toBe('77000');
    expect(String(totals.total)).toBe('847000');
  });

  it('is exact where ordinary numbers are not', () => {
    const totals = calculateTotals(
      [
        { quantity: '1', unitPrice: '0.1' },
        { quantity: '1', unitPrice: '0.2' },
        { quantity: '0.35', unitPrice: '0.1' }, // 0.035 rounds up to 0.04
      ],
      '0',
      '0',
    );
    expect(String(totals.total)).toBe('0.34');
  });
});
