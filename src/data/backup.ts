import type { Account, Category, Entry, Person, Recurring } from '../domain/model';
import { isValidISODate, validateEntry } from '../domain/validate';
import type { ImportBatch } from './db';
import { log } from './logger';
import { AppError, type Repository } from './repository';
import { sanitizeSettings, type AppSettings } from './settings';

export const BACKUP_APP = 'spend-wise';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: {
    accounts: Account[];
    categories: Category[];
    people: Person[];
    entries: Entry[];
    recurring: Recurring[];
    imports: ImportBatch[];
    settings: AppSettings;
  };
}

const NOT_A_BACKUP = 'That isn’t a Spend Wise backup. Choose a file you saved with “Back up now”.';
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200;
const ENTRY_TYPES = new Set(['expense', 'income', 'family_support', 'reward', 'transfer', 'lend', 'repayment', 'pass_through_in', 'seettu_instalment', 'seettu_payout', 'set_aside', 'fund_release']);
const ACCOUNT_KINDS = new Set(['bank', 'cash', 'wallet']);

export async function createBackup(repo: Repository): Promise<BackupFile> {
  const { db } = repo;
  const [accounts, categories, people, entries, recurring, imports, settings] = await Promise.all([
    db.accounts.toArray(), db.categories.toArray(), db.people.toArray(), db.entries.toArray(),
    db.recurring.toArray(), db.imports.toArray(), repo.getSettings(),
  ]);
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: { accounts, categories, people, entries, recurring, imports, settings } };
}

/** Read and check a backup file's text. Throws an AppError with a plain message if anything is wrong. */
export function parseBackup(text: string): BackupFile {
  if (text.length > MAX_BACKUP_BYTES) throw new AppError('That file is too large to be a backup.');
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AppError(NOT_A_BACKUP);
  }
  if (!isObj(json) || json.app !== BACKUP_APP || typeof json.version !== 'number' || !isObj(json.data)) throw new AppError(NOT_A_BACKUP);
  if (json.version > BACKUP_VERSION) throw new AppError('This backup was made by a newer version of the app. Update the app and try again.');
  const d = json.data;
  const arr = (k: string): unknown[] => {
    const v = d[k];
    if (!Array.isArray(v)) throw new AppError(NOT_A_BACKUP);
    return v;
  };
  const accounts = arr('accounts').map((a): Account => {
    if (!isObj(a) || !isStr(a.id) || !isStr(a.name) || !ACCOUNT_KINDS.has(a.kind as string) || !Number.isSafeInteger(a.openingBalance)) throw new AppError(NOT_A_BACKUP);
    return { id: a.id, name: a.name, kind: a.kind as Account['kind'], openingBalance: a.openingBalance as number, ...(a.archived === true ? { archived: true } : {}), ...(typeof a.position === 'number' ? { position: a.position } : {}) };
  });
  const categories = arr('categories').map((c): Category => {
    if (!isObj(c) || !isStr(c.id) || !isStr(c.name) || (c.parentId !== undefined && !isStr(c.parentId))) throw new AppError(NOT_A_BACKUP);
    return { id: c.id, name: c.name, ...(c.parentId ? { parentId: c.parentId as string } : {}), ...(c.archived === true ? { archived: true } : {}), ...(typeof c.position === 'number' ? { position: c.position } : {}) };
  });
  const people = arr('people').map((p): Person => {
    if (!isObj(p) || !isStr(p.id) || !isStr(p.name) || (p.remindOn !== undefined && !isValidISODate(p.remindOn))) throw new AppError(NOT_A_BACKUP);
    return { id: p.id, name: p.name, ...(p.remindOn ? { remindOn: p.remindOn as string } : {}) };
  });
  const recurring = arr('recurring').map((r): Recurring => {
    if (!isObj(r) || !isStr(r.id) || !isStr(r.name) || !Number.isSafeInteger(r.defaultAmount) || typeof r.amountVaries !== 'boolean' || !Number.isInteger(r.dueDay) || !isStr(r.accountId) || (r.type !== 'expense' && r.type !== 'seettu_instalment') || typeof r.active !== 'boolean') throw new AppError(NOT_A_BACKUP);
    return r as unknown as Recurring;
  });
  const accountIds = new Set(accounts.map((a) => a.id));
  const personIds = new Set(people.map((p) => p.id));
  const categoryIds = new Set(categories.map((c) => c.id));
  const entries = arr('entries').map((e): Entry => {
    if (!isObj(e) || !isStr(e.id) || !ENTRY_TYPES.has(e.type as string) || typeof e.createdAt !== 'string') throw new AppError(NOT_A_BACKUP);
    const entry = e as unknown as Entry;
    if (validateEntry(entry, accountIds)) throw new AppError(NOT_A_BACKUP);
    if ((entry.personId && !personIds.has(entry.personId)) || (entry.categoryId && !categoryIds.has(entry.categoryId))) throw new AppError('This backup is inconsistent and cannot be restored.');
    return entry;
  });
  const imports = arr('imports').map((i): ImportBatch => {
    if (!isObj(i) || !isStr(i.id) || typeof i.fileName !== 'string' || typeof i.importedAt !== 'string' || !Number.isInteger(i.entryCount) || !isObj(i.adjustments)) throw new AppError(NOT_A_BACKUP);
    return i as unknown as ImportBatch;
  });
  return { app: BACKUP_APP, version: json.version, exportedAt: String(json.exportedAt ?? ''), data: { accounts, categories, people, entries, recurring, imports, settings: sanitizeSettings(d.settings) } };
}

/** Replace everything on this phone with the backup. All or nothing. */
export async function restoreBackup(repo: Repository, file: BackupFile): Promise<void> {
  const { db } = repo;
  const d = file.data;
  await db.transaction('rw', [db.accounts, db.categories, db.people, db.entries, db.recurring, db.imports, db.settings], async () => {
    await Promise.all([db.accounts.clear(), db.categories.clear(), db.people.clear(), db.entries.clear(), db.recurring.clear(), db.imports.clear(), db.settings.clear()]);
    await db.accounts.bulkAdd(d.accounts);
    await db.categories.bulkAdd(d.categories);
    await db.people.bulkAdd(d.people);
    await db.entries.bulkAdd(d.entries);
    await db.recurring.bulkAdd(d.recurring);
    await db.imports.bulkAdd(d.imports);
    await db.settings.put({ key: 'app', value: { ...d.settings, onboardingDone: true } });
  });
  log.info('backup', 'Backup restored');
}

export function backupFileName(date = new Date(), kind = 'backup'): string {
  return `spend-wise-${kind}-${date.toISOString().slice(0, 10)}.json`;
}

/** Entries as CSV for a spreadsheet. Cells that start with = + - @ are prefixed so a spreadsheet cannot run them as a formula. */
export function entriesToCsv(entries: Entry[], accounts: Account[], categories: Category[], people: Person[]): string {
  const acc = new Map(accounts.map((a) => [a.id, a.name]));
  const cat = new Map(categories.map((c) => [c.id, c]));
  const per = new Map(people.map((p) => [p.id, p.name]));
  const cell = (v: string): string => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = [['Date', 'Type', 'Amount (₹)', 'Account', 'To account', 'Category', 'Person', 'Description', 'Note']];
  for (const e of entries.filter((x) => !x.deletedAt).sort((a, b) => a.date.localeCompare(b.date))) {
    const c = e.categoryId ? cat.get(e.categoryId) : undefined;
    const parent = c?.parentId ? cat.get(c.parentId) : undefined;
    rows.push([
      e.date, e.type, (e.amount / 100).toFixed(2), acc.get(e.accountId ?? '') ?? '', acc.get(e.toAccountId ?? '') ?? '',
      c ? (parent ? `${parent.name} > ${c.name}` : c.name) : '', per.get(e.personId ?? '') ?? '', e.description, e.note ?? '',
    ]);
  }
  return rows.map((r) => r.map((v) => cell(String(v))).join(',')).join('\n');
}
