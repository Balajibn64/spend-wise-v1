import type { ISODate } from './dates';
import type { Paise } from './money';

export type AccountKind = 'bank' | 'cash' | 'wallet';

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Money in the account when tracking began (or after an import adjustment). */
  openingBalance: Paise;
  archived?: boolean;
  /** Display order. */
  position?: number;
}

export interface Category {
  id: string;
  name: string;
  /** Present for a subcategory. Only one level of nesting is allowed. */
  parentId?: string;
  archived?: boolean;
  /** Display order. */
  position?: number;
}

export interface Person {
  id: string;
  name: string;
  remindOn?: ISODate;
}

/**
 * What an entry is. The type decides how it affects accounts, people, spending and savings
 * (see the table in docs/05-architecture.md).
 */
export type EntryType =
  | 'expense'
  | 'income'
  | 'family_support'
  | 'reward'
  | 'transfer'
  | 'lend'
  | 'repayment'
  | 'pass_through_in'
  | 'seettu_instalment'
  | 'seettu_payout'
  | 'set_aside'
  | 'fund_release';

export interface Entry {
  id: string;
  date: ISODate;
  type: EntryType;
  /** Always positive. The type gives the direction. */
  amount: Paise;
  /** The account the money leaves or arrives in. Not used for set_aside and fund_release. */
  accountId?: string;
  /** Transfers only: the account that receives the money. */
  toAccountId?: string;
  categoryId?: string;
  description: string;
  /** Optional longer note about the entry, up to 500 characters. */
  note?: string;
  /** Income only: the salary that starts a new pay cycle. */
  isSalary?: boolean;
  personId?: string;
  /** Expenses only: the part of the amount somebody else paid or will repay. */
  othersShare?: Paise;
  recurringId?: string;
  importBatchId?: string;
  /** How the entry was added, shown on the detail screen. */
  source?: 'typed' | 'voice' | 'import' | 'recurring';
  createdAt: string;
  /** Soft delete: the entry stays in history but no longer counts. */
  deletedAt?: string;
}

export interface Recurring {
  id: string;
  name: string;
  /** What it normally costs the user. For a seettu this is the user's own share. */
  defaultAmount: Paise;
  /** If true, the amount is asked every month (seettu, recharges). */
  amountVaries: boolean;
  /** Day of the month, 1 to 31 (clamped to the month's length). */
  dueDay: number;
  accountId: string;
  type: 'expense' | 'seettu_instalment';
  categoryId?: string;
  /** Stop after this many payments (an EMI), or leave empty to continue. */
  endAfterPayments?: number | null;
  active: boolean;
  /** Payments due before this date are not expected (set at first run, because the opening balances already reflect them). */
  activeFrom?: ISODate;
}
