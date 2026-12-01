import type { Entry } from './model';

export const MAX_AMOUNT: number = 100_000_000_000; // ₹100 crore in paise, a sanity limit
export const MAX_TEXT = 200;
export const MAX_NOTE = 500;

/** True for a real calendar date written YYYY-MM-DD. */
export function isValidISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export type EntryInput = Omit<Entry, 'id' | 'createdAt'>;

/**
 * Check one entry before it is saved. Returns a plain-language problem, or null if it is fine.
 * `accountIds` are the accounts that exist and are not archived.
 */
export function validateEntry(e: EntryInput, accountIds: ReadonlySet<string>): string | null {
  if (!Number.isSafeInteger(e.amount) || e.amount <= 0) return 'Enter an amount above ₹0.';
  if (e.amount > MAX_AMOUNT) return 'That amount is too large.';
  if (!isValidISODate(e.date)) return 'That date is not valid.';
  if (typeof e.description !== 'string' || e.description.length > MAX_TEXT) return 'The description is too long.';
  if (e.isSalary !== undefined && (typeof e.isSalary !== 'boolean' || (e.isSalary && e.type !== 'income'))) return 'Only income can be marked as salary.';
  if (e.note !== undefined && (typeof e.note !== 'string' || e.note.length > MAX_NOTE)) return 'The note is too long.';
  const needsAccount = e.type !== 'set_aside' && e.type !== 'fund_release';
  if (needsAccount && (!e.accountId || !accountIds.has(e.accountId))) return 'Choose an account.';
  if (e.type === 'transfer') {
    if (!e.toAccountId || !accountIds.has(e.toAccountId)) return 'Choose the account the money goes to.';
    if (e.toAccountId === e.accountId) return 'Choose two different accounts.';
  }
  if ((e.type === 'lend' || e.type === 'repayment' || e.type === 'pass_through_in') && !e.personId) return 'Choose a person.';
  if (e.othersShare !== undefined) {
    if (e.type !== 'expense') return 'Only an expense can have a share paid by someone else.';
    if (!Number.isSafeInteger(e.othersShare) || e.othersShare < 0 || e.othersShare > e.amount) return 'The other person’s share must be between ₹0 and the amount.';
    if (e.othersShare > 0 && !e.personId) return 'Choose who paid part of this.';
  }
  return null;
}
