/** All money is held as whole paise (1 rupee = 100 paise) so no floating-point error can creep in. */
export type Paise = number;

/** Convert rupees, as a number or text such as "₹1,200.50", to paise. */
export function toPaise(rupees: number | string): Paise {
  const n = typeof rupees === 'string' ? Number(rupees.replace(/[₹,\s]/g, '')) : rupees;
  if (!Number.isFinite(n)) throw new RangeError(`Not an amount: ${String(rupees)}`);
  return Math.round(n * 100);
}

/** Insert Indian digit grouping (1,00,000) into a string of digits. */
function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

export interface FormatOptions {
  /** Show a leading + for positive amounts. Negative amounts always show −. */
  sign?: boolean;
}

/** ₹1,40,000 style. Paise are shown only when the amount has them (₹3.45), never as ₹200.00. */
export function formatRupees(paise: Paise, options: FormatOptions = {}): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = groupIndian(String(rupees)) + (rem ? `.${String(rem).padStart(2, '0')}` : '');
  const sign = negative ? '−' : options.sign && abs > 0 ? '+' : '';
  return `${sign}₹${body}`;
}
