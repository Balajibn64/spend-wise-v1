import { STARTER_CATEGORIES } from './categories';
import type { Account, Entry, Person } from './model';
import type { ParseContext } from './parser';

export const ACCOUNTS: Account[] = [
  { id: 'hdfc', name: 'HDFC Bank', kind: 'bank', openingBalance: 1_420_000 },
  { id: 'indian', name: 'Indian Bank', kind: 'bank', openingBalance: 315_000 },
  { id: 'cash', name: 'Cash', kind: 'cash', openingBalance: 64_000 },
  { id: 'amazon', name: 'Amazon Pay', kind: 'wallet', openingBalance: 18_000 },
];

export const PEOPLE: Person[] = [
  { id: 'ravi', name: 'Ravi' },
  { id: 'father', name: 'Father' },
];

let n = 0;
export function entry(partial: Partial<Entry> & Pick<Entry, 'type' | 'amount'>): Entry {
  n += 1;
  return { id: `e${n}`, date: '2026-11-21', description: 'x', createdAt: '2026-11-21T10:00:00Z', ...partial };
}

export const CTX: ParseContext = {
  today: '2026-11-21',
  accounts: ACCOUNTS,
  categories: STARTER_CATEGORIES,
  people: PEOPLE,
  rules: {},
  defaultAccountId: 'indian',
};
