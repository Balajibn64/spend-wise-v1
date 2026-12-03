import { ACCOUNTS, entry } from './fixtures';
import {
  accountBalances, fundBalance, incomeBySource, live, personBalances, safeToSpend, seettuNet, spendingByCategory, summarize,
} from './ledger';
import { STARTER_CATEGORIES } from './categories';

describe('account balances', () => {
  it('applies each entry type to the right account', () => {
    const entries = [
      entry({ type: 'expense', amount: 10_000, accountId: 'cash' }),
      entry({ type: 'income', amount: 50_000, accountId: 'hdfc' }),
      entry({ type: 'transfer', amount: 500_000, accountId: 'hdfc', toAccountId: 'indian' }),
      entry({ type: 'reward', amount: 2_500, accountId: 'amazon' }),
    ];
    const b = accountBalances(ACCOUNTS, entries);
    expect(b.cash).toBe(64_000 - 10_000);
    expect(b.hdfc).toBe(1_420_000 + 50_000 - 500_000);
    expect(b.indian).toBe(315_000 + 500_000);
    expect(b.amazon).toBe(20_500);
  });
  it('ignores deleted entries', () => {
    const e = entry({ type: 'expense', amount: 10_000, accountId: 'cash', deletedAt: '2026-11-22T00:00:00Z' });
    expect(live([e])).toHaveLength(0);
    expect(accountBalances(ACCOUNTS, [e]).cash).toBe(64_000);
  });
});

describe('people balances', () => {
  it('records lending, partial repayment and money held for family', () => {
    const entries = [
      entry({ type: 'lend', amount: 250_000, accountId: 'indian', personId: 'ravi' }),
      entry({ type: 'repayment', amount: 50_000, accountId: 'cash', personId: 'ravi' }),
      entry({ type: 'pass_through_in', amount: 300_000, accountId: 'hdfc', personId: 'father' }),
    ];
    const p = personBalances(entries);
    expect(p.ravi).toBe(200_000);
    expect(p.father).toBe(-300_000);
  });
  it('handles an EMI part-paid by family that was sent earlier (design example J4)', () => {
    const entries = [
      entry({ type: 'pass_through_in', amount: 300_000, accountId: 'hdfc', personId: 'father' }),
      entry({ type: 'expense', amount: 500_000, accountId: 'indian', personId: 'father', othersShare: 300_000 }),
    ];
    expect(personBalances(entries).father).toBe(0);
    expect(summarize(entries, '2026-11-01', '2026-11-30').spent).toBe(200_000);
  });
  it('keeps a leftover as money held when the payment is smaller than what was sent', () => {
    const entries = [
      entry({ type: 'pass_through_in', amount: 300_000, accountId: 'hdfc', personId: 'father' }),
      entry({ type: 'expense', amount: 280_000, accountId: 'indian', personId: 'father', othersShare: 280_000 }),
    ];
    expect(personBalances(entries).father).toBe(-20_000);
  });
  it('records a reimbursement due after paying first (design example J5)', () => {
    const entries = [entry({ type: 'expense', amount: 500_000, accountId: 'indian', personId: 'father', othersShare: 300_000 })];
    expect(personBalances(entries).father).toBe(300_000);
    entries.push(entry({ type: 'repayment', amount: 300_000, accountId: 'hdfc', personId: 'father' }));
    expect(personBalances(entries).father).toBe(0);
  });
});

describe('summary, savings and seettu', () => {
  it('does not count transfers, lending or pass-through as spending, but a seettu instalment is spending and not saving', () => {
    const entries = [
      entry({ type: 'expense', amount: 20_000, accountId: 'cash' }),
      entry({ type: 'transfer', amount: 500_000, accountId: 'hdfc', toAccountId: 'indian' }),
      entry({ type: 'lend', amount: 100_000, accountId: 'cash', personId: 'ravi' }),
      entry({ type: 'seettu_instalment', amount: 2_000_000, accountId: 'hdfc' }),
      entry({ type: 'pass_through_in', amount: 300_000, accountId: 'hdfc', personId: 'father' }),
    ];
    const s = summarize(entries, '2026-11-01', '2026-11-30');
    expect(s.spent).toBe(20_000 + 2_000_000);
    expect(s.saved).toBe(0);
    expect(s.income).toBe(0);
  });
  it('counts income, rewards and family support as money in', () => {
    const entries = [
      entry({ type: 'income', amount: 1_000_000, accountId: 'hdfc' }),
      entry({ type: 'reward', amount: 2_500, accountId: 'amazon' }),
      entry({ type: 'family_support', amount: 1_100_000, accountId: 'hdfc' }),
    ];
    expect(summarize(entries, '2026-11-01', '2026-11-30').income).toBe(2_102_500);
  });
  it('only counts entries inside the period', () => {
    const entries = [entry({ type: 'expense', amount: 10_000, accountId: 'cash', date: '2026-10-31' })];
    expect(summarize(entries, '2026-11-01', '2026-11-30').spent).toBe(0);
  });
  it('tracks the seettu net position and the Emergency fund', () => {
    const entries = [
      entry({ type: 'seettu_instalment', amount: 2_000_000, accountId: 'hdfc' }),
      entry({ type: 'seettu_instalment', amount: 2_000_000, accountId: 'hdfc' }),
      entry({ type: 'seettu_payout', amount: 3_000_000, accountId: 'hdfc' }),
      entry({ type: 'set_aside', amount: 300_000 }),
      entry({ type: 'fund_release', amount: 50_000 }),
    ];
    expect(seettuNet(entries)).toBe(1_000_000);
    expect(fundBalance(entries)).toBe(250_000);
  });
});

describe('safe to spend (design example)', () => {
  it('is ₹990 from ₹17,990 bank and cash − ₹11,000 due − ₹3,000 held − ₹3,000 set aside', () => {
    const entries = [
      entry({ type: 'pass_through_in', amount: 300_000, accountId: 'hdfc', personId: 'father' }),
      entry({ type: 'set_aside', amount: 300_000 }),
    ];
    // Opening balances in the fixture already include these amounts, so rebase the HDFC opening balance.
    const accounts = ACCOUNTS.map((a) => (a.id === 'hdfc' ? { ...a, openingBalance: a.openingBalance - 300_000 } : a));
    const s = safeToSpend(accounts, entries, 1_100_000);
    expect(s.bankAndCash).toBe(1_799_000);
    expect(s.heldForOthers).toBe(300_000);
    expect(s.setAside).toBe(300_000);
    expect(s.total).toBe(99_000);
  });
  it('leaves the Amazon Pay wallet out', () => {
    const s = safeToSpend(ACCOUNTS, [], 0);
    expect(s.bankAndCash).toBe(1_799_000);
  });
  it('can go negative', () => {
    expect(safeToSpend(ACCOUNTS, [], 2_000_000).total).toBeLessThan(0);
  });
});

describe('spending by category', () => {
  it('rolls subcategories up into the main category and sorts biggest first', () => {
    const entries = [
      entry({ type: 'expense', amount: 90_000, accountId: 'cash', categoryId: 'food-snacks' }),
      entry({ type: 'expense', amount: 64_000, accountId: 'cash', categoryId: 'food-groceries' }),
      entry({ type: 'expense', amount: 10_000, accountId: 'cash', categoryId: 'food' }),
      entry({ type: 'expense', amount: 140_000, accountId: 'cash', categoryId: 'transport-petrol' }),
    ];
    const r = spendingByCategory(entries, STARTER_CATEGORIES, '2026-11-01', '2026-11-30');
    expect(r.map((c) => c.name)).toEqual(['Food', 'Transport']);
    const food = r[0]!;
    expect(food.total).toBe(164_000);
    expect(food.children.map((c) => c.name)).toEqual(['Snacks', 'Groceries']);
  });
  it('uses only the user share of a split expense', () => {
    const entries = [entry({ type: 'expense', amount: 500_000, accountId: 'cash', categoryId: 'bills-mobile', personId: 'father', othersShare: 300_000 })];
    expect(spendingByCategory(entries, STARTER_CATEGORIES, '2026-11-01', '2026-11-30')[0]!.total).toBe(200_000);
  });
});

describe('income by source', () => {
  it('groups money in by where it came from, biggest first, inside the period only', () => {
    const entries = [
      entry({ type: 'income', amount: 5_000_000, accountId: 'hdfc', description: 'Salary', isSalary: true, date: '2026-11-30' }),
      entry({ type: 'income', amount: 200_000, accountId: 'hdfc', description: 'Interest', date: '2026-12-02' }),
      entry({ type: 'income', amount: 100_000, accountId: 'hdfc', description: 'interest', date: '2026-12-03' }), // same source, other case
      entry({ type: 'family_support', amount: 500_000, accountId: 'hdfc', date: '2026-12-01' }),
      entry({ type: 'reward', amount: 2_500, accountId: 'amazon', date: '2026-12-01' }),
      entry({ type: 'expense', amount: 99_000, accountId: 'cash', date: '2026-12-01' }), // not income
      entry({ type: 'income', amount: 700_000, accountId: 'hdfc', description: 'Old', date: '2026-10-01' }), // before the period
    ];
    const rows = incomeBySource(entries, '2026-11-30', '2026-12-31');
    expect(rows.map((r) => [r.name, r.total])).toEqual([['Salary', 5_000_000], ['Family support', 500_000], ['Interest', 300_000], ['Rewards', 2_500]]);
  });
});
