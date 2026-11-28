import { accountEffect } from '../domain/ledger';
import type { Account, Category, Entry } from '../domain/model';
import type { Paise } from '../domain/money';
import { isValidISODate, validateEntry, type EntryInput } from '../domain/validate';
import type { ImportBatch } from './db';
import { log } from './logger';
import { AppError, uid, type Repository } from './repository';

export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 50_000;

export type FieldKey = 'date' | 'amount' | 'type' | 'category' | 'subcategory' | 'account' | 'toAccount' | 'note';
export type Mapping = Partial<Record<FieldKey, number>>;
export type DateOrder = 'DMY' | 'MDY' | 'YMD';
export interface Table { headers: string[]; rows: unknown[][] }

/* ---------- reading files ---------- */

/** Minimal CSV reader: quotes, escaped quotes, newlines inside quotes, BOM, and , ; or tab separators. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const count = (c: string): number => firstLine.split(c).length - 1;
  const delim = [',', ';', '\t'].reduce((best, c) => (count(c) > count(best) ? c : best), ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function toTable(raw: unknown[][]): Table {
  if (raw.length < 2) throw new AppError('That file has no rows to import.');
  if (raw.length - 1 > MAX_IMPORT_ROWS) throw new AppError(`That file has more than ${MAX_IMPORT_ROWS.toLocaleString('en-IN')} rows. Split it and import it in parts.`);
  const headers = (raw[0] as unknown[]).map((h) => String(h ?? '').trim());
  return { headers, rows: raw.slice(1) };
}

/** Read a CSV or Excel (.xlsx) file in the browser. Nothing is uploaded. */
export async function readTable(file: File): Promise<Table> {
  if (file.size > MAX_IMPORT_BYTES) throw new AppError('That file is too large. The limit is 20 MB.');
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith('.xlsx')) {
      // The "universal" reader unzips on the main thread. The "browser" one starts a background worker,
      // which some phones, browsers and security settings refuse, so it is not used.
      const { readSheet } = await import('read-excel-file/universal'); // loaded only when needed
      return toTable((await readSheet(file)) as unknown[][]);
    }
    if (name.endsWith('.xls')) throw new AppError('Old .xls files are not supported. Open it in Excel or Sheets and save it as .xlsx or .csv, then try again.');
    if (name.endsWith('.csv') || name.endsWith('.txt') || file.type.startsWith('text/')) return toTable(parseCsv(await file.text()));
  } catch (e) {
    if (e instanceof AppError) throw e;
    log.error('import', e);
    throw new AppError('That Excel file could not be read. Open it in Excel or Google Sheets, save it as CSV, and import the CSV instead.');
  }
  throw new AppError('Choose a CSV or Excel (.xlsx) file.');
}

/* ---------- guessing columns, dates and amounts ---------- */

const HEADER_HINTS: Record<FieldKey, RegExp> = {
  date: /^(date|day|txn date|transaction date|time)\b/i,
  amount: /^(amount|amt|value|rs|inr|money|sum)\b/i,
  type: /^(type|income\/expense|income expense|in\/out|dr\/cr|kind)\b/i,
  category: /^(category|cat|main category)\b/i,
  subcategory: /^(sub[- ]?category|sub cat|subcat)\b/i,
  account: /^(account|from account|wallet|bank|paid from)\b/i,
  toAccount: /^(to account|transfer to|destination)\b/i,
  note: /^(note|notes|description|desc|memo|details|remarks?|title)\b/i,
};

/** Match columns to fields from their headings. The user can change every choice. */
export function guessMapping(headers: string[]): Mapping {
  const mapping: Mapping = {};
  const used = new Set<number>();
  for (const field of ['toAccount', 'subcategory', 'date', 'amount', 'type', 'category', 'account', 'note'] as FieldKey[]) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && HEADER_HINTS[field].test(h.trim()));
    if (i >= 0) { mapping[field] = i; used.add(i); }
  }
  return mapping;
}

const pad = (n: number): string => String(n).padStart(2, '0');
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Work out whether dates are day-first, month-first or year-first by looking at the values. */
export function detectDateOrder(values: unknown[]): DateOrder {
  let dmy = false, mdy = false;
  for (const v of values) {
    if (typeof v !== 'string') continue;
    if (/^\d{4}[-/.]/.test(v.trim())) return 'YMD';
    const m = v.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
    if (!m) continue;
    if (Number(m[1]) > 12) dmy = true;
    if (Number(m[2]) > 12) mdy = true;
  }
  return mdy && !dmy ? 'MDY' : 'DMY';
}

/** Read one date cell as YYYY-MM-DD, or null if it is not a real date. */
export function parseDateValue(v: unknown, order: DateOrder): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  if (typeof v === 'number' && v > 20000 && v < 80000) return fromSerial(v); // an Excel date serial number
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/[T ]\d{1,2}:\d{2}.*$/, '');
  let y: number, m: number, d: number;
  let mt = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (mt) [y, m, d] = [Number(mt[1]), Number(mt[2]), Number(mt[3])] as [number, number, number];
  else if ((mt = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/))) {
    const a = Number(mt[1]), b = Number(mt[2]);
    y = Number(mt[3]) < 100 ? 2000 + Number(mt[3]) : Number(mt[3]);
    [d, m] = order === 'MDY' ? [b, a] : [a, b];
  } else if ((mt = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -,]*(\d{2,4})$/))) {
    d = Number(mt[1]); m = MONTHS.indexOf((mt[2] as string).toLowerCase()) + 1; y = Number(mt[3]) < 100 ? 2000 + Number(mt[3]) : Number(mt[3]);
    if (m === 0) return null;
  } else return null;
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  return isValidISODate(iso) ? iso : null;
}

function fromSerial(n: number): string {
  const ms = Math.round((n - 25569) * 86400000);
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Read an amount cell as signed paise. Handles ₹, Rs, commas, (123) and a unicode minus. */
export function parseAmountValue(v: unknown): Paise | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  if (typeof v !== 'string') return null;
  let s = v.trim().replace(/[₹\s]|rs\.?|inr/gi, '').replace(/,/g, '').replace(/−/g, '-');
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (/dr$/i.test(s)) { negative = true; s = s.slice(0, -2); } else if (/cr$/i.test(s)) s = s.slice(0, -2);
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Math.round(parseFloat(s) * 100);
  return negative ? -Math.abs(n) : n;
}

/* ---------- names found in the file, and building the plan ---------- */

const cellText = (row: unknown[], i: number | undefined): string => (i === undefined ? '' : String(row[i] ?? '').trim());

/** Placeholder for an account or category that does not exist yet and will be created when the import is saved. */
export const NEW_PREFIX = 'new:';

/**
 * A name without the icon that Money Manager puts in front of it ("<icon> Food"), so it matches "Food".
 * The icon is a private-use or symbol character, or a CJK compatibility character, followed by a space.
 * Ordinary words in any language (Tamil, Hindi, English) are never removed.
 */
export function normalizeName(s: string): string {
  return s.replace(/^[\p{Co}\p{S}\p{Extended_Pictographic}\uF900-\uFAFF]{1,3}\s+/u, '')
    .replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}\p{M})\]]+$/u, '').replace(/\s+/g, ' ').trim();
}
const sameName = (a: string, b: string): boolean => normalizeName(a).toLowerCase() === normalizeName(b).toLowerCase();

/** "Main › Sub" tidied up, as the import shows and creates it. */
export function tidyPath(path: string): string {
  return path.split('›').map(normalizeName).filter(Boolean).join(' › ');
}

export interface FoundNames { accounts: string[]; categories: string[]; types: string[] }

export function collectNames(table: Table, mapping: Mapping): FoundNames {
  const accounts = new Set<string>(), categories = new Set<string>(), types = new Set<string>();
  for (const row of table.rows) {
    for (const f of ['account', 'toAccount'] as const) { const a = cellText(row, mapping[f]); if (a) accounts.add(a); }
    const c = cellText(row, mapping.category), sub = cellText(row, mapping.subcategory);
    if (c) categories.add(sub ? `${c} › ${sub}` : c);
    const t = cellText(row, mapping.type); if (t) types.add(t);
  }
  return { accounts: [...accounts].sort(), categories: [...categories].sort(), types: [...types].sort() };
}

export type RowType = 'expense' | 'income' | 'transfer' | 'skip';
export function guessRowType(label: string): RowType {
  const l = label.toLowerCase();
  if (/transfer/.test(l)) return 'transfer';
  if (/income|credit|deposit|salary|received|\bin\b|cr/.test(l)) return 'income';
  if (/expense|debit|withdraw|spent|payment|\bout\b|dr/.test(l)) return 'expense';
  return 'skip';
}

export interface ImportMaps {
  /** File account name to our account id, or null to skip those rows. */
  accounts: Record<string, string | null>;
  /** File category (or "Main › Sub") to our category id, or null for none. */
  categories: Record<string, string | null>;
  /** File type label to what it means. */
  types: Record<string, RowType>;
}

/** Fill in matches by name so most rows need no decision. */
export function suggestMaps(found: FoundNames, accounts: Account[], categories: Category[]): ImportMaps {
  const maps: ImportMaps = { accounts: {}, categories: {}, types: {} };
  for (const n of found.accounts) {
    maps.accounts[n] = accounts.find((a) => !a.archived && (sameName(a.name, n) || sameName(a.name.split(' ')[0] ?? '', n)))?.id ?? null;
  }
  for (const n of found.categories) {
    const [main, sub] = n.split('›').map((p) => p.trim());
    const mainCat = categories.find((c) => !c.parentId && !c.archived && sameName(c.name, main ?? ''));
    const subCat = mainCat && sub ? categories.find((c) => c.parentId === mainCat.id && !c.archived && sameName(c.name, sub)) : undefined;
    maps.categories[n] = (sub ? subCat : mainCat)?.id ?? `${NEW_PREFIX}${tidyPath(n)}`;
  }
  for (const n of found.types) maps.types[n] = guessRowType(n);
  return maps;
}

export interface ImportOptions {
  mapping: Mapping;
  dateOrder: DateOrder;
  maps: ImportMaps;
  /** Used when the file has no account column. */
  defaultAccountId: string;
  /** With no type column, a negative amount is spending and a positive one is income. */
  signMeansType: boolean;
}

export interface PlannedRow { row: number; entry: EntryInput }
export interface RowProblem { row: number; reason: string }
export interface ImportPlan { ready: PlannedRow[]; duplicates: PlannedRow[]; problems: RowProblem[]; skipped: number }

const dupKey = (e: Pick<EntryInput, 'date' | 'amount' | 'description' | 'type'>): string =>
  `${e.date}|${e.amount}|${e.description.toLowerCase()}|${e.type === 'income' ? 'in' : 'out'}`;

/** Turn the rows into entries, flagging duplicates (same date, amount and note as an existing entry) and problem rows. */
export function buildPlan(table: Table, o: ImportOptions, accounts: Account[], existing: Entry[]): ImportPlan {
  const ids = new Set(accounts.filter((a) => !a.archived).map((a) => a.id));
  for (const v of Object.values(o.maps.accounts)) if (v?.startsWith(NEW_PREFIX)) ids.add(v);
  const seen = new Set(existing.filter((e) => !e.deletedAt && (e.type === 'expense' || e.type === 'income')).map(dupKey));
  const plan: ImportPlan = { ready: [], duplicates: [], problems: [], skipped: 0 };
  if (o.mapping.date === undefined || o.mapping.amount === undefined) throw new AppError('Choose the date and amount columns.');

  table.rows.forEach((row, idx) => {
    const n = idx + 2; // the spreadsheet row number, counting the heading row
    const date = parseDateValue(row[o.mapping.date as number], o.dateOrder);
    if (!date) return void plan.problems.push({ row: n, reason: 'Date not recognised' });
    const signed = parseAmountValue(row[o.mapping.amount as number]);
    if (signed === null || signed === 0) return void plan.problems.push({ row: n, reason: signed === 0 ? 'Amount is zero' : 'No amount' });

    let type: RowType;
    const typeLabel = cellText(row, o.mapping.type);
    if (o.mapping.type !== undefined) {
      type = o.maps.types[typeLabel] ?? 'skip';
      if (typeLabel === '') return void plan.problems.push({ row: n, reason: 'No type' });
    } else type = o.signMeansType ? (signed < 0 ? 'expense' : 'income') : 'expense';
    if (type === 'skip') { plan.skipped++; return; }

    const accName = cellText(row, o.mapping.account);
    let accountId: string | null = o.defaultAccountId;
    if (o.mapping.account !== undefined && accName) {
      accountId = o.maps.accounts[accName] ?? null;
      if (!accountId) { plan.skipped++; return; }
    }
    const catText = (() => { const c = cellText(row, o.mapping.category), s = cellText(row, o.mapping.subcategory); return c ? (s ? `${c} › ${s}` : c) : ''; })();
    const categoryId = catText ? o.maps.categories[catText] ?? undefined : undefined;
    const description = cellText(row, o.mapping.note).slice(0, 200) || catText || 'Imported entry';
    const amount = Math.abs(signed);

    let entry: EntryInput;
    if (type === 'transfer') {
      const toName = cellText(row, o.mapping.toAccount);
      const toId = toName ? o.maps.accounts[toName] : null;
      if (!toId) return void plan.problems.push({ row: n, reason: 'Transfer without a destination account' });
      entry = { date, type: 'transfer', amount, accountId, toAccountId: toId, description, source: 'import' };
    } else {
      entry = { date, type, amount, accountId, description, source: 'import', ...(type === 'expense' && categoryId ? { categoryId } : {}) };
    }
    const problem = validateEntry(entry, ids);
    if (problem) return void plan.problems.push({ row: n, reason: problem });
    (seen.has(dupKey(entry)) ? plan.duplicates : plan.ready).push({ row: n, entry });
  });
  return plan;
}

/* ---------- applying and undoing ---------- */

/**
 * Save the planned rows as one import. Each account's starting balance is adjusted by the opposite of the
 * imported entries' net effect, so today's balances and safe-to-spend do not move (decision 25).
 */
export async function applyImport(repo: Repository, rows: PlannedRow[], fileName: string): Promise<ImportBatch> {
  if (!rows.length) throw new AppError('There is nothing to import.');
  const { db } = repo;
  const batchId = uid();
  const now = new Date().toISOString();
  const adjustments: Record<string, Paise> = {};
  let entries: Entry[] = [];
  await db.transaction('rw', [db.accounts, db.categories, db.entries, db.imports], async () => {
    // Create any accounts and categories the user chose to add, then point the rows at them.
    const newAccountIds = new Map<string, string>();
    const existingAccounts = await db.accounts.toArray();
    let accPos = Math.max(-1, ...existingAccounts.map((a) => a.position ?? 0));
    const accountFor = async (placeholder: string | undefined): Promise<string | undefined> => {
      if (!placeholder?.startsWith(NEW_PREFIX)) return placeholder;
      let id = newAccountIds.get(placeholder);
      if (!id) {
        id = uid();
        newAccountIds.set(placeholder, id);
        await db.accounts.add({ id, name: placeholder.slice(NEW_PREFIX.length).slice(0, 60), kind: 'bank', openingBalance: 0, position: ++accPos });
      }
      return id;
    };
    const allCats = await db.categories.toArray();
    let catPos = Math.max(-1, ...allCats.map((c) => c.position ?? 0));
    const catIds = new Map<string, string>();
    const categoryFor = async (placeholder: string | undefined): Promise<string | undefined> => {
      if (!placeholder?.startsWith(NEW_PREFIX)) return placeholder;
      const cached = catIds.get(placeholder);
      if (cached) return cached;
      const [main, sub] = placeholder.slice(NEW_PREFIX.length).split('›').map((s) => s.trim());
      if (!main) return undefined;
      let mainCat = allCats.find((c) => !c.parentId && !c.archived && sameName(c.name, main));
      if (!mainCat) { mainCat = { id: uid(), name: main.slice(0, 60), position: ++catPos }; allCats.push(mainCat); await db.categories.add(mainCat); }
      let target = mainCat;
      if (sub) {
        let subCat = allCats.find((c) => c.parentId === mainCat!.id && !c.archived && sameName(c.name, sub));
        if (!subCat) { subCat = { id: uid(), name: sub.slice(0, 60), parentId: mainCat.id, position: ++catPos }; allCats.push(subCat); await db.categories.add(subCat); }
        target = subCat;
      }
      catIds.set(placeholder, target.id);
      return target.id;
    };
    entries = [];
    for (const r of rows) {
      const accountId = await accountFor(r.entry.accountId);
      const toAccountId = await accountFor(r.entry.toAccountId);
      const categoryId = await categoryFor(r.entry.categoryId);
      entries.push({ ...r.entry, id: uid(), createdAt: now, importBatchId: batchId, ...(accountId ? { accountId } : {}), ...(toAccountId ? { toAccountId } : {}), ...(categoryId ? { categoryId } : {}) });
    }
    const accounts = await db.accounts.toArray();
    for (const a of accounts) {
      const net = entries.reduce((sum, e) => sum + accountEffect(e, a.id), 0);
      if (net !== 0) {
        adjustments[a.id] = -net;
        await db.accounts.update(a.id, { openingBalance: a.openingBalance - net });
      }
    }
    await db.entries.bulkAdd(entries);
    await db.imports.add({ id: batchId, fileName: fileName.slice(0, 200), importedAt: now, entryCount: entries.length, adjustments });
  });
  log.info('import', `Imported ${entries.length} entries`);
  return { id: batchId, fileName, importedAt: now, entryCount: entries.length, adjustments };
}

/** Remove a whole import and put the starting balances back. */
export async function undoImport(repo: Repository, batchId: string): Promise<void> {
  const { db } = repo;
  await db.transaction('rw', [db.accounts, db.entries, db.imports], async () => {
    const batch = await db.imports.get(batchId);
    if (!batch || batch.undoneAt) throw new AppError('That import was already undone.');
    for (const [accountId, adj] of Object.entries(batch.adjustments)) {
      const a = await db.accounts.get(accountId);
      if (a) await db.accounts.update(accountId, { openingBalance: a.openingBalance - adj });
    }
    const ids = (await db.entries.where('importBatchId').equals(batchId).primaryKeys()) as string[];
    await db.entries.bulkDelete(ids);
    await db.imports.update(batchId, { undoneAt: new Date().toISOString() });
  });
  log.info('import', 'Import undone');
}
