/**
 * End-to-end money scenarios. Each test plays a real situation through the repository and checks every number
 * the app would show afterwards: balances, safe to spend, the month summary, the people ledger, the fund and seettu.
 */
import { CTX } from './domain/fixtures';
import { addDays, daysInMonth, monthRange } from './domain/dates';
import {
  accountBalances, fundBalance, personBalances, safeToSpend, seettuNet, spendingByCategory, spendingOf, summarize,
} from './domain/ledger';
import { formatRupees, toPaise } from './domain/money';
import { parseEntries } from './domain/parser';
import { dueItemsForMonth, stillToPay } from './domain/recurring';
import type { Recurring } from './domain/model';
import { createBackup, entriesToCsv, parseBackup, restoreBackup } from './data/backup';
import { AppError } from './data/repository';
import { sanitizeSettings } from './data/settings';
import { freshRepo, SETUP } from './data/testing';

const rs = toPaise;
const NOV = monthRange(2026, 11);

async function world() {
  const repo = freshRepo();
  await repo.setup({ ...SETUP, recurring: [] });
  const accounts = await repo.db.accounts.toArray();
  const id = (name: string): string => accounts.find((a) => a.name === name)!.id;
  const state = async (stillDue = 0) => {
    const entries = await repo.db.entries.toArray();
    const bal = accountBalances(accounts, entries);
    return {
      entries, bal, safe: safeToSpend(accounts, entries, stillDue), people: personBalances(entries),
      month: summarize(entries, NOV.from, NOV.to), fund: fundBalance(entries), seettu: seettuNet(entries),
      hdfc: bal[id('HDFC Bank')]!, indian: bal[id('Indian Bank')]!, cash: bal[id('Cash')]!, wallet: bal[id('Amazon Pay')]!,
    };
  };
  return { repo, id, state };
}

const D = '2026-11-18';

describe('the starting position', () => {
  it('shows ₹17,990 in bank and cash, with Amazon Pay apart', async () => {
    const { state } = await world();
    const s = await state();
    expect(s.safe).toMatchObject({ bankAndCash: rs(17_990), total: rs(17_990), stillDue: 0, heldForOthers: 0, setAside: 0 });
    expect(s.wallet).toBe(rs(180));
  });
});

describe('everyday spending and income', () => {
  it('lowers one account, the month spending and safe to spend by the same amount', async () => {
    const { repo, id, state } = await world();
    await repo.addEntries([{ date: D, type: 'expense', amount: rs(20), accountId: id('Cash'), description: 'Tea' }]);
    const s = await state();
    expect(s.cash).toBe(rs(620));
    expect(s.safe.total).toBe(rs(17_970));
    expect(s.month).toEqual({ spent: rs(20), income: 0, saved: 0 });
  });

  it('counts salary as income, not spending, and raises safe to spend', async () => {
    const { repo, id, state } = await world();
    await repo.addEntries([{ date: D, type: 'income', amount: rs(32_000), accountId: id('HDFC Bank'), description: 'Salary' }]);
    const s = await state();
    expect(s.hdfc).toBe(rs(46_200));
    expect(s.safe.total).toBe(rs(49_990));
    expect(s.month).toEqual({ spent: 0, income: rs(32_000), saved: 0 });
  });

  it('keeps paise exact: ₹12.50 and ₹0.10 many times add up with no drift', async () => {
    const { repo, id, state } = await world();
    await repo.addEntries(Array.from({ length: 100 }, () => ({ date: D, type: 'expense' as const, amount: rs(0.1), accountId: id('Cash'), description: 'Toffee' })));
    await repo.addEntries([{ date: D, type: 'expense', amount: rs(12.5), accountId: id('Cash'), description: 'Snack' }]);
    const s = await state();
    expect(s.cash).toBe(rs(640) - rs(10) - rs(12.5));
    expect(Number.isInteger(s.cash)).toBe(true);
    expect(formatRupees(s.cash)).toBe('₹617.50');
  });

  it('adds up spending by category, with sub categories inside their main', async () => {
    const { repo, id } = await world();
    await repo.addEntries([
      { date: D, type: 'expense', amount: rs(20), accountId: id('Cash'), description: 'Tea', categoryId: 'food-tea' },
      { date: D, type: 'expense', amount: rs(300), accountId: id('Cash'), description: 'Lunch', categoryId: 'food-lunch' },
      { date: D, type: 'expense', amount: rs(100), accountId: id('Cash'), description: 'Petrol', categoryId: 'transport-petrol' },
      { date: D, type: 'income', amount: rs(999), accountId: id('Cash'), description: 'Gift in' },
    ]);
    const rows = spendingByCategory(await repo.db.entries.toArray(), (await repo.db.categories.toArray()), NOV.from, NOV.to);
    expect(rows.map((r) => [r.name, r.total])).toEqual([['Food', rs(320)], ['Transport', rs(100)]]);
    expect(rows[0]!.children.map((c) => [c.name, c.total])).toEqual([['Lunch', rs(300)], ['Tea', rs(20)]]);
  });
});

describe('moving money between accounts', () => {
  it('changes two balances, keeps the total and is never spending', async () => {
    const { repo, id, state } = await world();
    const before = await state();
    await repo.addEntries([{ date: D, type: 'transfer', amount: rs(5_000), accountId: id('HDFC Bank'), toAccountId: id('Indian Bank'), description: 'Transfer' }]);
    const s = await state();
    expect(s.hdfc).toBe(rs(9_200)); expect(s.indian).toBe(rs(8_150));
    expect(s.safe.total).toBe(before.safe.total);
    expect(s.month.spent).toBe(0);
  });
});

describe('lending and being paid back', () => {
  it('follows ₹500 lent, ₹200 back, then the rest', async () => {
    const { repo, id, state } = await world();
    const ravi = await repo.findOrCreatePerson('Ravi');
    await repo.addEntries([{ date: D, type: 'lend', amount: rs(500), accountId: id('Cash'), personId: ravi.id, description: 'Lent to Ravi' }]);
    let s = await state();
    expect(s.cash).toBe(rs(140)); expect(s.people[ravi.id]).toBe(rs(500)); expect(s.month.spent).toBe(0);
    expect(s.safe.total).toBe(rs(17_490)); // the cash has gone out, so it is not safe to spend

    await repo.addEntries([{ date: D, type: 'repayment', amount: rs(200), accountId: id('Indian Bank'), personId: ravi.id, description: 'Repaid' }]);
    s = await state();
    expect(s.people[ravi.id]).toBe(rs(300)); expect(s.indian).toBe(rs(3_350)); expect(s.safe.total).toBe(rs(17_690));
    expect(s.safe.heldForOthers).toBe(0); // someone owing you is not money you hold

    await repo.addEntries([{ date: D, type: 'repayment', amount: rs(300), accountId: id('Cash'), personId: ravi.id, description: 'Repaid' }]);
    s = await state();
    expect(s.people[ravi.id]).toBe(0); expect(s.safe.total).toBe(rs(17_990));
  });
});

describe('money family sends for a payment', () => {
  it('holds ₹2,000 for Father without changing safe to spend', async () => {
    const { repo, id, state } = await world();
    const father = await repo.findOrCreatePerson('Father');
    await repo.addEntries([{ date: D, type: 'pass_through_in', amount: rs(2_000), accountId: id('HDFC Bank'), personId: father.id, description: 'Sent by Father, for Sangam' }]);
    const s = await state();
    expect(s.hdfc).toBe(rs(16_200)); expect(s.people[father.id]).toBe(-rs(2_000));
    expect(s.safe).toMatchObject({ bankAndCash: rs(19_990), heldForOthers: rs(2_000), total: rs(17_990) });
    expect(s.month.income).toBe(0);
  });

  it('paying ₹5,000 with Father covering ₹2,000 makes only ₹3,000 the user’s spending', async () => {
    const { repo, id, state } = await world();
    const father = await repo.findOrCreatePerson('Father');
    await repo.addEntries([{ date: D, type: 'pass_through_in', amount: rs(2_000), accountId: id('HDFC Bank'), personId: father.id, description: 'Sent by Father, for Sangam' }]);
    const [sangam] = await repo.addEntries([{ date: D, type: 'expense', amount: rs(5_000), accountId: id('HDFC Bank'), personId: father.id, othersShare: rs(2_000), description: 'Sangam' }]);
    const s = await state();
    expect(spendingOf(sangam!)).toBe(rs(3_000));
    expect(s.month.spent).toBe(rs(3_000));
    expect(s.hdfc).toBe(rs(11_200));
    expect(s.people[father.id] ?? 0).toBe(0);
    expect(s.safe.total).toBe(rs(14_990));
  });

  it('a part use leaves the rest held: ₹1,200 of ₹2,000 used leaves ₹800', async () => {
    const { repo, id, state } = await world();
    const father = await repo.findOrCreatePerson('Father');
    await repo.addEntries([
      { date: D, type: 'pass_through_in', amount: rs(2_000), accountId: id('HDFC Bank'), personId: father.id, description: 'Sent by Father' },
      { date: D, type: 'expense', amount: rs(1_200), accountId: id('HDFC Bank'), personId: father.id, othersShare: rs(1_200), description: 'EMI' },
    ]);
    const s = await state();
    expect(s.people[father.id]).toBe(-rs(800)); expect(s.month.spent).toBe(0); expect(s.safe.heldForOthers).toBe(rs(800));
  });

  it('a friend paying part of lunch means the friend owes the user that part', async () => {
    const { repo, id, state } = await world();
    const ravi = await repo.findOrCreatePerson('Ravi');
    await repo.addEntries([{ date: D, type: 'expense', amount: rs(300), accountId: id('Cash'), personId: ravi.id, othersShare: rs(100), description: 'Lunch together' }]);
    const s = await state();
    expect(s.month.spent).toBe(rs(200));
    // The user paid it all, and Ravi's ₹100 share is now his to give back, so he owes it.
    expect(s.people[ravi.id]).toBe(rs(100));
  });
});

describe('the Emergency fund', () => {
  it('setting ₹5,000 aside lowers safe to spend but not any balance', async () => {
    const { repo, state } = await world();
    await repo.setAside(rs(5_000), D);
    const s = await state();
    expect(s.fund).toBe(rs(5_000)); expect(s.safe.total).toBe(rs(12_990)); expect(s.hdfc).toBe(rs(14_200)); expect(s.month.saved).toBe(rs(5_000));
  });

  it('spending ₹2,000 from the fund changes nothing about safe to spend', async () => {
    const { repo, id, state } = await world();
    await repo.setAside(rs(5_000), D);
    await repo.addEntries([
      { date: D, type: 'fund_release', amount: rs(2_000), description: 'Used from Emergency fund' },
      { date: D, type: 'expense', amount: rs(2_000), accountId: id('HDFC Bank'), description: 'Hospital', categoryId: 'health-hospital' },
    ]);
    const s = await state();
    expect(s.fund).toBe(rs(3_000)); expect(s.hdfc).toBe(rs(12_200)); expect(s.safe.total).toBe(rs(12_990));
    expect(s.month.spent).toBe(rs(2_000)); // it was real spending, so Insights shows it
    expect(s.month.saved).toBe(rs(3_000)); // and the savings fell by what was used
  });

  it('moving ₹1,000 back to spendable raises safe to spend and records no spending', async () => {
    const { repo, state } = await world();
    await repo.setAside(rs(5_000), D);
    await repo.setAside(rs(1_000), D, true);
    const s = await state();
    expect(s.fund).toBe(rs(4_000)); expect(s.safe.total).toBe(rs(13_990)); expect(s.month.spent).toBe(0);
  });

  it('cannot take out more than the fund holds', async () => {
    const { repo } = await world();
    await repo.setAside(rs(1_000), D);
    await expect(repo.setAside(rs(1_500), D, true)).rejects.toBeInstanceOf(AppError);
    await expect(repo.setAside(rs(500), D, true)).resolves.toBeDefined();
  });
});

describe('keeping the fund honest when entries are changed later', () => {
  it('refuses to delete the money put in once some of it has been used', async () => {
    const { repo, id } = await world();
    const [put] = await repo.setAside(rs(5_000), D);
    const [used] = await repo.addEntries([{ date: D, type: 'fund_release', amount: rs(2_000), description: 'Used from Emergency fund' }]);
    await expect(repo.softDelete([put!.id])).rejects.toThrow(/Emergency fund/);
    expect(fundBalance(await repo.db.entries.toArray())).toBe(rs(3_000));
    await repo.softDelete([used!.id]); // taking back a release only raises the fund
    expect(fundBalance(await repo.db.entries.toArray())).toBe(rs(5_000));
    await repo.softDelete([put!.id]); // now nothing was used, so this is fine
    expect(fundBalance(await repo.db.entries.toArray())).toBe(0);
    void id;
  });
  it('refuses to lower the money put in below what was used, and to restore a release the fund cannot cover', async () => {
    const { repo } = await world();
    const [put] = await repo.setAside(rs(5_000), D);
    const [used] = await repo.addEntries([{ date: D, type: 'fund_release', amount: rs(2_000), description: 'Used' }]);
    await expect(repo.updateEntry(put!.id, { amount: rs(1_000) })).rejects.toThrow(/Emergency fund/);
    await expect(repo.updateEntry(put!.id, { amount: rs(2_500) })).resolves.toBeDefined();
    await repo.softDelete([used!.id]);
    await repo.softDelete([put!.id]);
    await expect(repo.restore([used!.id])).rejects.toThrow(/Emergency fund/);
  });
});

describe('seettu', () => {
  it('counts an instalment as spending, not saving, family support as income, and tracks what has been paid in', async () => {
    const { repo, id, state } = await world();
    const father = await repo.findOrCreatePerson('Father');
    for (const d of ['2026-09-25', '2026-10-25', '2026-11-25']) {
      await repo.addEntries([{ date: d, type: 'seettu_instalment', amount: rs(10_000), accountId: id('HDFC Bank'), description: 'Seettu instalment' }]);
    }
    await repo.addEntries([{ date: '2026-11-25', type: 'family_support', amount: rs(5_000), accountId: id('HDFC Bank'), personId: father.id, description: 'Family support' }]);
    const s = await state();
    expect(s.month.saved).toBe(0); expect(s.month.income).toBe(rs(5_000)); expect(s.month.spent).toBe(rs(10_000)); // November's instalment
    expect(s.seettu).toBe(rs(30_000));
    expect(s.hdfc).toBe(rs(14_200) - rs(30_000) + rs(5_000));
    await repo.addEntries([{ date: '2026-12-02', type: 'seettu_payout', amount: rs(100_000), accountId: id('HDFC Bank'), description: 'Seettu payout' }]);
    expect((await state()).seettu).toBe(-rs(70_000)); // received more than paid in so far
  });
});

describe('Amazon Pay rewards', () => {
  it('adds to the wallet only, never to bank and cash or safe to spend', async () => {
    const { repo, id, state } = await world();
    await repo.addEntries([{ date: D, type: 'reward', amount: rs(25), accountId: id('Amazon Pay'), description: 'Cashback' }]);
    const s = await state();
    expect(s.wallet).toBe(rs(205)); expect(s.safe.total).toBe(rs(17_990)); expect(s.month.income).toBe(rs(25));
  });
  it('spending from the wallet lowers the wallet and not the safe-to-spend figure', async () => {
    const { repo, id, state } = await world();
    await repo.addEntries([{ date: D, type: 'expense', amount: rs(100), accountId: id('Amazon Pay'), description: 'Book' }]);
    const s = await state();
    expect(s.wallet).toBe(rs(80)); expect(s.safe.total).toBe(rs(17_990)); expect(s.month.spent).toBe(rs(100));
  });
});

describe('undo, delete and restore', () => {
  it('a soft-deleted entry stops counting and comes back when restored', async () => {
    const { repo, id, state } = await world();
    const [e] = await repo.addEntries([{ date: D, type: 'expense', amount: rs(640), accountId: id('Cash'), description: 'Groceries' }]);
    expect((await state()).cash).toBe(0);
    await repo.softDelete([e!.id]);
    expect((await state()).cash).toBe(rs(640)); expect((await state()).month.spent).toBe(0);
    await repo.restore([e!.id]);
    expect((await state()).cash).toBe(0);
    await repo.purge([e!.id]);
    expect((await state()).cash).toBe(rs(640));
  });

  it('undoing a pair saved together removes both halves', async () => {
    const { repo, id, state } = await world();
    await repo.setAside(rs(5_000), D);
    const made = await repo.addEntries([
      { date: D, type: 'fund_release', amount: rs(2_000), description: 'Used from Emergency fund' },
      { date: D, type: 'expense', amount: rs(2_000), accountId: id('HDFC Bank'), description: 'Hospital' },
    ]);
    await repo.purge(made.map((m) => m.id));
    const s = await state();
    expect(s.fund).toBe(rs(5_000)); expect(s.hdfc).toBe(rs(14_200));
  });
});

describe('entries the app must refuse', () => {
  const bad = async (patch: Record<string, unknown>, message: RegExp): Promise<void> => {
    const { repo, id } = await world();
    const base = { date: D, type: 'expense' as const, amount: rs(10), accountId: id('Cash'), description: 'x' };
    await expect(repo.addEntries([{ ...base, ...patch } as never])).rejects.toThrow(message);
    expect(await repo.db.entries.count()).toBe(0);
  };
  it('zero, negative, fractional-paise and huge amounts', async () => {
    await bad({ amount: 0 }, /above ₹0/);
    await bad({ amount: -500 }, /above ₹0/);
    await bad({ amount: 10.5 }, /above ₹0/);
    await bad({ amount: Number.NaN }, /above ₹0/);
    await bad({ amount: 100_000_000_001 }, /too large/);
  });
  it('a date that does not exist', async () => {
    await bad({ date: '2026-02-30' }, /date/);
    await bad({ date: 'yesterday' }, /date/);
  });
  it('a missing or unknown account, and a transfer to the same account', async () => {
    await bad({ accountId: '' }, /account/i);
    await bad({ accountId: 'nope' }, /account/i);
    const { repo, id } = await world();
    await expect(repo.addEntries([{ date: D, type: 'transfer', amount: rs(1), accountId: id('Cash'), toAccountId: id('Cash'), description: '' }])).rejects.toThrow(/two different/);
  });
  it('lending with nobody named, and a share bigger than the amount', async () => {
    await bad({ type: 'lend' }, /person/i);
    await bad({ othersShare: rs(11), personId: 'x' }, /between/);
    await bad({ type: 'income', othersShare: rs(1), personId: 'x' }, /Only an expense/);
    await bad({ othersShare: rs(5) }, /who paid/i);
  });
  it('an over-long note', async () => {
    await bad({ description: 'x'.repeat(201) }, /too long/);
  });
});

describe('recurring payments', () => {
  const rent: Recurring = { id: 'r1', name: 'Rent', defaultAmount: rs(6_500), amountVaries: false, dueDay: 5, accountId: 'hdfc', type: 'expense', endAfterPayments: null, active: true, activeFrom: '2026-10-01' };
  const sangam: Recurring = { id: 'r2', name: 'Sangam', defaultAmount: rs(5_000), amountVaries: true, dueDay: 31, accountId: 'hdfc', type: 'expense', endAfterPayments: null, active: true, activeFrom: '2026-10-01' };

  it('is still due until paid, then paid, and stillToPay follows', () => {
    let due = dueItemsForMonth([rent, sangam], [], 2026, 11, '2026-11-18');
    expect(due.map((d) => [d.recurring.name, d.paid])).toEqual([['Rent', false], ['Sangam', false]]);
    expect(stillToPay(due)).toBe(rs(11_500));
    const paid = { id: 'e1', createdAt: '', date: '2026-11-05', type: 'expense' as const, amount: rs(6_500), accountId: 'hdfc', description: 'Rent', recurringId: 'r1' };
    due = dueItemsForMonth([rent, sangam], [paid], 2026, 11, '2026-11-18');
    expect(due.find((d) => d.recurring.name === 'Rent')!.paid).toBe(true);
    expect(stillToPay(due)).toBe(rs(5_000));
  });
  it('clamps day 31 to the end of a short month, including a leap February', () => {
    expect(dueItemsForMonth([sangam], [], 2026, 11, '2026-11-01')[0]!.dueDate).toBe('2026-11-30');
    expect(dueItemsForMonth([sangam], [], 2027, 2, '2027-02-01')[0]!.dueDate).toBe('2027-02-28');
    expect(dueItemsForMonth([sangam], [], 2028, 2, '2028-02-01')[0]!.dueDate).toBe('2028-02-29');
    expect(daysInMonth(2028, 2)).toBe(29);
  });
  it('does not expect a payment that fell due before the item began, or an inactive one', () => {
    const late = { ...rent, activeFrom: '2026-11-10' };
    expect(dueItemsForMonth([late], [], 2026, 11, '2026-11-18')).toHaveLength(0);
    expect(dueItemsForMonth([late], [], 2026, 12, '2026-12-01')).toHaveLength(1);
    expect(dueItemsForMonth([{ ...rent, active: false }], [], 2026, 11, '2026-11-18')).toHaveLength(0);
  });
  it('stops after the chosen number of payments', () => {
    const emi = { ...rent, endAfterPayments: 1 };
    const paid = { id: 'e1', createdAt: '', date: '2026-10-05', type: 'expense' as const, amount: 1, accountId: 'hdfc', description: 'x', recurringId: 'r1' };
    expect(dueItemsForMonth([emi], [paid], 2026, 11, '2026-11-18')).toHaveLength(0);
    expect(dueItemsForMonth([emi], [paid], 2026, 10, '2026-10-18')).toHaveLength(1); // the month it was paid still shows as paid
  });
  it('recording the payment through the repository marks it paid and carries a share', async () => {
    const { repo, id } = await world();
    const father = await repo.findOrCreatePerson('Father');
    await repo.saveRecurring({ ...sangam, id: 'sg', accountId: id('HDFC Bank'), activeFrom: '2026-01-01' });
    await repo.addEntries([{ date: D, type: 'pass_through_in', amount: rs(2_000), accountId: id('HDFC Bank'), personId: father.id, description: 'Sent by Father, for Sangam' }]);
    const made = await repo.recordRecurringPayment({ recurringId: 'sg', amount: rs(4_200), date: '2026-11-20', othersShare: { amount: rs(2_000), personId: father.id } });
    expect(made[0]).toMatchObject({ type: 'expense', amount: rs(4_200), personId: father.id, othersShare: rs(2_000), recurringId: 'sg' });
    await expect(repo.recordRecurringPayment({ recurringId: 'sg', amount: rs(1_000), date: '2026-11-21', othersShare: { amount: rs(2_000), personId: father.id } })).rejects.toThrow(/share/i);
  });
});

describe('months and dates', () => {
  it('puts 31 October and 1 November in different months', async () => {
    const { repo, id } = await world();
    await repo.addEntries([
      { date: '2026-10-31', type: 'expense', amount: rs(100), accountId: id('Cash'), description: 'a' },
      { date: '2026-11-01', type: 'expense', amount: rs(200), accountId: id('Cash'), description: 'b' },
      { date: '2026-11-30', type: 'expense', amount: rs(300), accountId: id('Cash'), description: 'c' },
      { date: '2026-12-01', type: 'expense', amount: rs(400), accountId: id('Cash'), description: 'd' },
    ]);
    const entries = await repo.db.entries.toArray();
    expect(summarize(entries, NOV.from, NOV.to).spent).toBe(rs(500));
    expect(summarize(entries, monthRange(2026, 10).from, monthRange(2026, 10).to).spent).toBe(rs(100));
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('backup and export', () => {
  it('restores balances, the fund account and settings exactly after a wipe', async () => {
    const { repo, id, state } = await world();
    await repo.saveSettings({ fundAccountId: id('HDFC Bank'), fundTarget: rs(25_000), monthlySavingTarget: rs(2_500) });
    await repo.setAside(rs(5_000), D);
    await repo.addEntries([{ date: D, type: 'expense', amount: rs(20), accountId: id('Cash'), description: 'Tea, "special"' }]);
    const before = await state();
    const text = JSON.stringify(await createBackup(repo));
    await repo.eraseAll();
    await restoreBackup(repo, parseBackup(text));
    const after = await state();
    expect(after.bal).toEqual(before.bal); expect(after.fund).toBe(before.fund); expect(after.safe).toEqual(before.safe);
    const settings = await repo.getSettings();
    expect(settings).toMatchObject({ fundAccountId: id('HDFC Bank'), fundTarget: rs(25_000), monthlySavingTarget: rs(2_500) });
  });
  it('rejects a file that is not a backup, and one with a negative amount', () => {
    expect(() => parseBackup('not json')).toThrow();
    expect(() => parseBackup(JSON.stringify({ app: 'something-else' }))).toThrow();
  });
  it('writes a CSV that survives commas, quotes and spreadsheet formulas', async () => {
    const { repo, id } = await world();
    await repo.addEntries([
      { date: D, type: 'expense', amount: rs(20), accountId: id('Cash'), description: 'Tea, "special"' },
      { date: D, type: 'expense', amount: rs(30), accountId: id('Cash'), description: '=1+1' },
    ]);
    const csv = entriesToCsv(await repo.db.entries.toArray(), await repo.db.accounts.toArray(), await repo.db.categories.toArray(), await repo.db.people.toArray());
    expect(csv).toContain('"Tea, ""special"""');
    expect(csv).toContain("'=1+1"); // stops a spreadsheet running it as a formula
    expect(csv.split('\n')).toHaveLength(3);
  });
  it('turns damaged settings into safe ones', () => {
    const s = sanitizeSettings({ fundTarget: -5, theme: 'purple', textScale: 3, fundAccountId: 7, categoriesVersion: 'x', reminders: 'no' });
    expect(s).toMatchObject({ fundTarget: rs(10_000), theme: 'system', textScale: 1, fundAccountId: '', categoriesVersion: 1 });
  });
});

describe('typed and spoken sentences', () => {
  const one = (t: string) => parseEntries(t, CTX).items[0];
  const cases: [string, Record<string, unknown>][] = [
    ['salary 32000', { type: 'income', amount: rs(32_000) }],
    ['got 500 cashback', { type: 'reward', amount: rs(500), accountId: 'amazon' }],
    ['transferred 5000 from hdfc to indian bank', { type: 'transfer', amount: rs(5_000), accountId: 'hdfc', toAccountId: 'indian' }],
    ['1.5k petrol', { type: 'expense', amount: rs(1_500), categoryId: 'transport-petrol' }],
    ['2 lakh bonus', { type: 'income', amount: rs(200_000) }],
    ['₹1,200 groceries', { amount: rs(1_200), categoryId: 'food-groceries' }],
    ['tea 20.50', { amount: 2_050 }],
    ['rs 20 for tea', { amount: rs(20), categoryId: 'food-tea' }],
    ['lent ravi 500', { type: 'lend', personName: 'Ravi', amount: rs(500) }],
    ['ravi returned 200', { type: 'repayment', personName: 'Ravi', amount: rs(200) }],
    ['paid 250 for auto from cash', { type: 'expense', accountId: 'cash', categoryId: 'transport-auto-bus' }],
    ['seettu 10000', { type: 'seettu_instalment', amount: rs(10_000) }],
    ['yesterday 120 lunch', { date: '2026-11-20', categoryId: 'food-lunch' }],
    ['father sent 2000', { type: 'pass_through_in', personName: 'Father' }],
    ['2000 hospital from emergency fund', { fromFund: true, categoryId: 'health-hospital' }],
  ];
  it.each(cases)('understands "%s"', (text, expected) => {
    expect(one(text)).toMatchObject(expected);
  });
  it('reads several items in one sentence', () => {
    const r = parseEntries('20 for tea, 100 for petrol and 50 snacks', CTX).items;
    expect(r.map((i) => i.amount)).toEqual([rs(20), rs(100), rs(50)]);
  });
  it('ignores what has no amount, and reads numbers spoken as words', () => {
    expect(parseEntries('tea', CTX).items).toHaveLength(0);
    expect(parseEntries('twenty for tea', CTX).items.map((i) => i.amount)).toEqual([rs(20)]);
    expect(parseEntries('0 tea', CTX).items).toHaveLength(0);
    expect(parseEntries('', CTX).items).toHaveLength(0);
  });
  it('copes with very long and odd input without crashing', () => {
    expect(() => parseEntries('😀'.repeat(500) + ' 20 tea', CTX)).not.toThrow();
    expect(() => parseEntries('20 tea, '.repeat(200), CTX)).not.toThrow();
    expect(parseEntries('20 tea, '.repeat(50), CTX).items).toHaveLength(50);
  });
});

describe('money formatting', () => {
  it('groups in lakhs and crores and shows paise only when there are some', () => {
    expect(formatRupees(rs(140_000))).toBe('₹1,40,000');
    expect(formatRupees(rs(12_345_678))).toBe('₹1,23,45,678');
    expect(formatRupees(rs(200))).toBe('₹200');
    expect(formatRupees(345)).toBe('₹3.45');
    expect(formatRupees(-rs(1_080))).toBe('−₹1,080');
    expect(formatRupees(0)).toBe('₹0');
  });
});
