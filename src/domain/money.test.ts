import { formatRupees, toPaise } from './money';

describe('money', () => {
  it('converts rupees to whole paise without float error', () => {
    expect(toPaise(0.29)).toBe(29);
    expect(toPaise('₹1,200.50')).toBe(120_050);
    expect(toPaise(19.99)).toBe(1999);
  });
  it('rejects things that are not amounts', () => {
    expect(() => toPaise('abc')).toThrow(RangeError);
  });
  it('uses Indian digit grouping', () => {
    expect(formatRupees(14_000_000)).toBe('₹1,40,000');
    expect(formatRupees(1_799_000)).toBe('₹17,990');
    expect(formatRupees(99_000)).toBe('₹990');
    expect(formatRupees(1_234_567_800)).toBe('₹1,23,45,678');
  });
  it('shows paise only when present and handles signs', () => {
    expect(formatRupees(20_000)).toBe('₹200');
    expect(formatRupees(345)).toBe('₹3.45');
    expect(formatRupees(-20_000)).toBe('−₹200');
    expect(formatRupees(2_500, { sign: true })).toBe('+₹25');
    expect(formatRupees(0, { sign: true })).toBe('₹0');
  });
});
