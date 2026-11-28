import Dexie, { type Table } from 'dexie';
import type { Account, Category, Entry, Person, Recurring } from '../domain/model';
import type { Paise } from '../domain/money';

export interface ImportBatch {
  id: string;
  fileName: string;
  importedAt: string;
  entryCount: number;
  /** Change made to each account's starting balance so today's balances do not move (decision 25). */
  adjustments: Record<string, Paise>;
  undoneAt?: string;
}

export interface SettingRow { key: string; value: unknown }

export class SpendWiseDB extends Dexie {
  accounts!: Table<Account, string>;
  categories!: Table<Category, string>;
  people!: Table<Person, string>;
  entries!: Table<Entry, string>;
  recurring!: Table<Recurring, string>;
  imports!: Table<ImportBatch, string>;
  settings!: Table<SettingRow, string>;

  constructor(name = 'spend-wise') {
    super(name);
    // Schema version 1. Add a new version(n) block for any later change; never edit this one.
    this.version(1).stores({
      accounts: 'id',
      categories: 'id, parentId',
      people: 'id',
      entries: 'id, date, type, accountId, personId, recurringId, importBatchId',
      recurring: 'id',
      imports: 'id',
      settings: 'key',
    });
  }
}

export const db = new SpendWiseDB();
