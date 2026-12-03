import type { ISODate } from './dates';
import { inRange } from './dates';
import type { Account, Category, Entry } from './model';
import type { Paise } from './money';

/** Entries that still count (not deleted). */
export const live = (entries: Entry[]): Entry[] => entries.filter((e) => !e.deletedAt);

/** How one entry changes the money in one account. */
export function accountEffect(e: Entry, accountId: string): Paise {
  switch (e.type) {
    case 'expense':
    case 'lend':
    case 'seettu_instalment':
      return e.accountId === accountId ? -e.amount : 0;
    case 'income':
    case 'family_support':
    case 'reward':
    case 'repayment':
    case 'pass_through_in':
    case 'seettu_payout':
      return e.accountId === accountId ? e.amount : 0;
    case 'transfer':
      return (e.toAccountId === accountId ? e.amount : 0) - (e.accountId === accountId ? e.amount : 0);
    case 'set_aside':
    case 'fund_release':
      return 0;
  }
}

export function accountBalance(account: Account, entries: Entry[]): Paise {
  return live(entries).reduce((sum, e) => sum + accountEffect(e, account.id), account.openingBalance);
}

export function accountBalances(accounts: Account[], entries: Entry[]): Record<string, Paise> {
  const result: Record<string, Paise> = {};
  for (const a of accounts) result[a.id] = accountBalance(a, entries);
  return result;
}

/**
 * How one entry changes what a person owes the user.
 * Positive means they owe the user; negative means the user holds money for them.
 */
export function personEffect(e: Entry): Paise {
  switch (e.type) {
    case 'expense':
      return e.personId ? (e.othersShare ?? 0) : 0;
    case 'lend':
      return e.personId ? e.amount : 0;
    case 'repayment':
    case 'pass_through_in':
      return e.personId ? -e.amount : 0;
    default:
      return 0;
  }
}

export function personBalances(entries: Entry[]): Record<string, Paise> {
  const result: Record<string, Paise> = {};
  for (const e of live(entries)) {
    if (!e.personId) continue;
    const effect = personEffect(e);
    if (effect !== 0) result[e.personId] = (result[e.personId] ?? 0) + effect;
  }
  return result;
}

/** The user's own spending in an entry: the whole amount minus any share somebody else covers. A seettu instalment is spending too. */
export function spendingOf(e: Entry): Paise {
  if (e.type === 'seettu_instalment') return e.amount;
  return e.type === 'expense' ? e.amount - (e.othersShare ?? 0) : 0;
}

/** Money in: income, family support and rewards. */
export function incomeOf(e: Entry): Paise {
  return e.type === 'income' || e.type === 'family_support' || e.type === 'reward' ? e.amount : 0;
}

/** Savings made: money set aside in the Emergency fund. (A seettu instalment is spending, not saving.) */
export function savedOf(e: Entry): Paise {
  if (e.type === 'set_aside') return e.amount;
  if (e.type === 'fund_release') return -e.amount;
  return 0;
}

export interface PeriodSummary {
  spent: Paise;
  income: Paise;
  saved: Paise;
}

export function summarize(entries: Entry[], from: ISODate, to: ISODate): PeriodSummary {
  const s: PeriodSummary = { spent: 0, income: 0, saved: 0 };
  for (const e of live(entries)) {
    if (!inRange(e.date, from, to)) continue;
    s.spent += spendingOf(e);
    s.income += incomeOf(e);
    s.saved += savedOf(e);
  }
  return s;
}

/** Money set aside in the Emergency fund, over all time. */
export function fundBalance(entries: Entry[]): Paise {
  return live(entries).reduce(
    (sum, e) => sum + (e.type === 'set_aside' ? e.amount : e.type === 'fund_release' ? -e.amount : 0),
    0,
  );
}

/** Seettu instalments paid minus payouts received, over all time. */
export function seettuNet(entries: Entry[]): Paise {
  return live(entries).reduce(
    (sum, e) => sum + (e.type === 'seettu_instalment' ? e.amount : e.type === 'seettu_payout' ? -e.amount : 0),
    0,
  );
}

export interface SafeToSpend {
  total: Paise;
  /** Bank and cash only. The Amazon Pay wallet is kept separate (decision 28). */
  bankAndCash: Paise;
  stillDue: Paise;
  heldForOthers: Paise;
  setAside: Paise;
}

export function safeToSpend(accounts: Account[], entries: Entry[], stillDue: Paise): SafeToSpend {
  const balances = accountBalances(accounts, entries);
  const bankAndCash = accounts
    .filter((a) => a.kind !== 'wallet' && !a.archived)
    .reduce((sum, a) => sum + (balances[a.id] ?? 0), 0);
  const heldForOthers = Object.values(personBalances(entries))
    .filter((v) => v < 0)
    .reduce((sum, v) => sum - v, 0);
  const setAside = fundBalance(entries);
  return { total: bankAndCash - stillDue - heldForOthers - setAside, bankAndCash, stillDue, heldForOthers, setAside };
}

/** Which source an income entry belongs to, and what to call it. */
export function incomeSourceOf(e: Entry): { key: string; name: string } {
  if (e.isSalary) return { key: 'salary', name: 'Salary' };
  if (e.type === 'family_support') return { key: 'family', name: 'Family support' };
  if (e.type === 'reward') return { key: 'reward', name: 'Rewards' };
  return { key: `income:${e.description.trim().toLowerCase()}`, name: e.description.trim() || 'Income' };
}

export interface IncomeSource { key: string; name: string; total: Paise; sample: Entry }

/** Money in by where it came from, biggest first: the salary, family support, rewards, and other income by what it was called. */
export function incomeBySource(entries: Entry[], from: ISODate, to: ISODate): IncomeSource[] {
  const rows = new Map<string, IncomeSource>();
  for (const e of live(entries)) {
    const amount = incomeOf(e);
    if (amount === 0 || !inRange(e.date, from, to)) continue;
    const { key, name } = incomeSourceOf(e);
    const row = rows.get(key);
    if (row) row.total += amount; else rows.set(key, { key, name, total: amount, sample: e });
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export interface CategoryTotal {
  categoryId: string;
  name: string;
  total: Paise;
  /** Spending inside subcategories. Entries placed directly on the main category are in `total` only. */
  children: { categoryId: string; name: string; total: Paise }[];
}

/** Spending by main category, biggest first; subcategory spending rolls up into its main category. */
export function spendingByCategory(
  entries: Entry[],
  categories: Category[],
  from: ISODate,
  to: ISODate,
  fallbackCategoryId = 'other',
): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id, c] as const));
  const tops = new Map<string, CategoryTotal>();
  for (const e of live(entries)) {
    const spend = spendingOf(e);
    if (spend === 0 || !inRange(e.date, from, to)) continue;
    const cat = byId.get(e.categoryId ?? '') ?? byId.get(e.type === 'seettu_instalment' ? 'seettu' : fallbackCategoryId) ?? byId.get(fallbackCategoryId);
    if (!cat) continue;
    const top = cat.parentId ? (byId.get(cat.parentId) ?? cat) : cat;
    let row = tops.get(top.id);
    if (!row) tops.set(top.id, (row = { categoryId: top.id, name: top.name, total: 0, children: [] }));
    row.total += spend;
    if (cat.parentId && cat.id !== top.id) {
      const child = row.children.find((c) => c.categoryId === cat.id);
      if (child) child.total += spend;
      else row.children.push({ categoryId: cat.id, name: cat.name, total: spend });
    }
  }
  const result = [...tops.values()].sort((a, b) => b.total - a.total);
  for (const r of result) r.children.sort((a, b) => b.total - a.total);
  return result;
}
