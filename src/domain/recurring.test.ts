import { entry } from './fixtures';
import type { Recurring } from './model';
import { dueItemsForMonth, stillToPay } from './recurring';

const rent: Recurring = { id: 'rent', name: 'Rent', defaultAmount: 650_000, amountVaries: false, dueDay: 5, accountId: 'hdfc', type: 'expense', active: true };
const emi: Recurring = { id: 'emi', name: 'Mobile EMI', defaultAmount: 460_000, amountVaries: false, dueDay: 10, accountId: 'indian', type: 'expense', endAfterPayments: 12, active: true };
const seettu: Recurring = { id: 'seettu', name: 'Seettu', defaultAmount: 1_000_000, amountVaries: true, dueDay: 25, accountId: 'hdfc', type: 'seettu_instalment', active: true };
const recharge: Recurring = { id: 'recharge', name: 'Recharges', defaultAmount: 100_000, amountVaries: true, dueDay: 28, accountId: 'indian', type: 'expense', active: true };

describe('recurring payments', () => {
  const entries = [
    entry({ type: 'expense', amount: 650_000, accountId: 'hdfc', recurringId: 'rent', date: '2026-11-05' }),
    entry({ type: 'expense', amount: 460_000, accountId: 'indian', recurringId: 'emi', date: '2026-11-10' }),
  ];
  it('marks paid items and totals what is still to pay (design example ₹11,000)', () => {
    const items = dueItemsForMonth([rent, emi, seettu, recharge], entries, 2026, 11, '2026-11-21');
    expect(items.map((i) => [i.recurring.id, i.paid])).toEqual([['rent', true], ['emi', true], ['seettu', false], ['recharge', false]]);
    expect(stillToPay(items)).toBe(1_100_000);
    expect(items.find((i) => i.recurring.id === 'seettu')!.daysUntil).toBe(4);
  });
  it('stops an EMI after its last payment but still shows a payment made this month', () => {
    const many = Array.from({ length: 12 }, (_, i) => entry({ type: 'expense', amount: 460_000, accountId: 'indian', recurringId: 'emi', date: `2026-${String(i % 12 + 1).padStart(2, '0')}-10` }));
    const dec = dueItemsForMonth([emi], many, 2027, 1, '2027-01-02');
    expect(dec).toHaveLength(0);
    const nov = dueItemsForMonth([emi], many, 2026, 11, '2026-11-21');
    expect(nov[0]!.paid).toBe(true);
  });
  it('clamps day 31 to the last day of a short month and flags overdue items', () => {
    const late: Recurring = { ...rent, id: 'late', dueDay: 31 };
    const items = dueItemsForMonth([late], [], 2026, 2, '2026-03-02');
    expect(items[0]!.dueDate).toBe('2026-02-28');
    expect(items[0]!.daysUntil).toBeLessThan(0);
  });
  it('does not expect payments due before the app was set up', () => {
    const fresh: Recurring = { ...rent, id: 'fresh', activeFrom: '2026-11-21' };
    const items = dueItemsForMonth([fresh, { ...seettu, activeFrom: '2026-11-21' }], [], 2026, 11, '2026-11-21');
    expect(items.map((i) => i.recurring.id)).toEqual(['seettu']);
    const next = dueItemsForMonth([fresh], [], 2026, 12, '2026-12-01');
    expect(next).toHaveLength(1);
  });
  it('ignores inactive items and deleted payments', () => {
    const deleted = entry({ type: 'expense', amount: 650_000, accountId: 'hdfc', recurringId: 'rent', date: '2026-11-05', deletedAt: 'x' });
    expect(dueItemsForMonth([{ ...rent, active: false }], [], 2026, 11, '2026-11-21')).toHaveLength(0);
    expect(dueItemsForMonth([rent], [deleted], 2026, 11, '2026-11-21')[0]!.paid).toBe(false);
  });
});
