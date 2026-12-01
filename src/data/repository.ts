import { CATEGORIES_VERSION, STARTER_CATEGORIES } from '../domain/categories';
import { fundBalance } from '../domain/ledger';
import type { Account, AccountKind, Category, Entry, Person, Recurring } from '../domain/model';
import type { Paise } from '../domain/money';
import { todayISO } from '../domain/dates';
import { MAX_TEXT, validateEntry, type EntryInput } from '../domain/validate';
import type { SpendWiseDB } from './db';
import { log } from './logger';
import { DEFAULT_SETTINGS, sanitizeSettings, type AppSettings } from './settings';

/** An error whose message is safe and useful to show to the user. */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppError';
  }
}

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const clean = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
/** A note keeps its line breaks. An empty one is dropped, and so is a salary mark that is off. */
const withNote = <T extends { note?: string; isSalary?: boolean }>(e: T): T => {
  const { note, isSalary, ...rest } = e;
  const n = typeof note === 'string' ? note.replace(/\r\n/g, '\n').trim() : '';
  return { ...rest, ...(n ? { note: n } : {}), ...(isSalary === true ? { isSalary: true } : {}) } as T;
};

export interface SetupInput {
  accounts: { name: string; kind: AccountKind; openingBalance: Paise }[];
  recurring: {
    name: string;
    defaultAmount: Paise;
    amountVaries: boolean;
    dueDay: number;
    accountName: string;
    type: Recurring['type'];
    categoryName?: string;
    endAfterPayments?: number | null;
  }[];
}

export interface RecurringPayment {
  recurringId: string;
  /** The full amount paid out of the account. */
  amount: Paise;
  date: string;
  /** Seettu only: money family sent towards this instalment. */
  familySupport?: { amount: Paise; personId?: string };
  /** Not seettu: part of the payment that someone who sent money for it covers, so it is not the user's spending. */
  othersShare?: { amount: Paise; personId: string };
}

export class Repository {
  constructor(readonly db: SpendWiseDB) {}

  /* ---------- settings ---------- */
  async getSettings(): Promise<AppSettings> {
    const row = await this.db.settings.get('app');
    return row ? sanitizeSettings(row.value) : { ...DEFAULT_SETTINGS };
  }

  /** Read, change and write in one step, so two saves at the same moment cannot undo each other. */
  async updateSettings(change: (current: AppSettings) => Partial<AppSettings>): Promise<AppSettings> {
    return this.db.transaction('rw', this.db.settings, async () => {
      const current = await this.getSettings();
      const next = sanitizeSettings({ ...current, ...change(current) });
      await this.db.settings.put({ key: 'app', value: next });
      return next;
    });
  }

  async saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    return this.updateSettings(() => patch);
  }

  /* ---------- first run ---------- */
  async isSetUp(): Promise<boolean> {
    return (await this.db.accounts.count()) > 0;
  }

  async setup(input: SetupInput): Promise<void> {
    if (!input.accounts.length) throw new AppError('Add at least one account.');
    await this.db.transaction('rw', [this.db.accounts, this.db.categories, this.db.recurring, this.db.settings], async () => {
      const accounts: Account[] = input.accounts.map((a) => {
        if (!Number.isSafeInteger(a.openingBalance)) throw new AppError('An opening balance is not valid.');
        return { id: uid(), name: clean(a.name), kind: a.kind, openingBalance: a.openingBalance, position: input.accounts.indexOf(a) };
      });
      await this.db.accounts.bulkAdd(accounts);
      await this.db.categories.bulkAdd(STARTER_CATEGORIES.map((c, i) => ({ ...c, position: i })));
      const byName = (n: string): Account | undefined => accounts.find((a) => a.name.toLowerCase() === n.toLowerCase());
      const recurring: Recurring[] = [];
      for (const r of input.recurring) {
        const account = byName(r.accountName) ?? accounts.find((a) => a.kind === 'bank') ?? accounts[0];
        if (!account) continue;
        const category = r.categoryName ? STARTER_CATEGORIES.find((c) => c.name === r.categoryName) : undefined;
        recurring.push({
          id: uid(), name: clean(r.name), defaultAmount: r.defaultAmount, amountVaries: r.amountVaries,
          dueDay: Math.min(31, Math.max(1, Math.round(r.dueDay))), accountId: account.id, type: r.type,
          ...(category ? { categoryId: category.id } : {}), endAfterPayments: r.endAfterPayments ?? null, active: true, activeFrom: todayISO(),
        });
      }
      if (recurring.length) await this.db.recurring.bulkAdd(recurring);
      const defaultAccount = accounts.find((a) => a.kind === 'bank') ?? accounts.find((a) => a.kind !== 'wallet') ?? accounts[0];
      await this.saveSettings({ onboardingDone: true, defaultAccountId: defaultAccount?.id ?? '', categoriesVersion: CATEGORIES_VERSION });
    });
    log.info('setup', 'First-run setup saved');
  }

  /** Give an existing phone the starter categories added since it was set up. Adds only what is missing, matching by name, and only once per version. */
  async addNewStarterCategories(): Promise<number> {
    if (!(await this.isSetUp())) return 0;
    const settings = await this.getSettings();
    if (settings.categoriesVersion >= CATEGORIES_VERSION) return 0;
    let added = 0;
    await this.db.transaction('rw', [this.db.categories, this.db.settings], async () => {
      const existing = await this.db.categories.toArray();
      const idFor = new Map<string, string>(); // starter id -> the id it has on this phone
      let position = existing.reduce((m, c) => Math.max(m, c.position ?? 0), 0);
      for (const c of STARTER_CATEGORIES) {
        const parentId = c.parentId ? idFor.get(c.parentId) : undefined;
        if (c.parentId && !parentId) continue;
        const found = existing.find((x) => x.id === c.id) ?? existing.find((x) => x.parentId === parentId && x.name.toLowerCase() === c.name.toLowerCase());
        if (found) { idFor.set(c.id, found.id); continue; }
        const made: Category = { id: c.id, name: c.name, ...(parentId ? { parentId } : {}), position: ++position };
        await this.db.categories.add(made);
        existing.push(made); idFor.set(c.id, made.id); added += 1;
      }
      await this.saveSettings({ categoriesVersion: CATEGORIES_VERSION });
    });
    if (added) log.info('data', `Added ${added} starter categories`);
    return added;
  }

  /* ---------- entries ---------- */
  private async activeAccountIds(): Promise<Set<string>> {
    return new Set((await this.db.accounts.toArray()).filter((a) => !a.archived).map((a) => a.id));
  }

  async addEntries(inputs: EntryInput[]): Promise<Entry[]> {
    if (!inputs.length) return [];
    const now = new Date().toISOString();
    // One transaction for the checks and the write: two saves at the same moment are taken in turn, so the fund check sees the first one.
    const entries = await this.db.transaction('rw', [this.db.entries, this.db.accounts], async () => {
      const accountIds = await this.activeAccountIds();
      const made: Entry[] = inputs.map((i) => {
        const problem = validateEntry(i, accountIds);
        if (problem) throw new AppError(problem);
        return withNote({ ...i, description: clean(i.description), id: uid(), createdAt: now });
      });
      // The fund cannot go below zero: money cannot be taken out of it that was never put in.
      const change = made.reduce((n, e) => n + (e.type === 'set_aside' ? e.amount : e.type === 'fund_release' ? -e.amount : 0), 0);
      if (change < 0 && fundBalance(await this.db.entries.toArray()) + change < 0) throw new AppError('The Emergency fund does not hold that much.');
      await this.db.entries.bulkAdd(made);
      return made;
    });
    log.info('entries', `Saved ${entries.length} entries`);
    return entries;
  }

  /** A change must not push the Emergency fund below zero (unless it was already, and the change does not make it worse). */
  private async fundMustStayCovered(change: (all: Entry[]) => Entry[]): Promise<void> {
    const all = await this.db.entries.toArray();
    const after = fundBalance(change(all));
    if (after < 0 && after < fundBalance(all)) throw new AppError('The Emergency fund does not hold that much. Take back the money used from it first.');
  }

  async updateEntry(id: string, patch: Partial<EntryInput>): Promise<Entry> {
    return this.db.transaction('rw', [this.db.entries, this.db.accounts], async () => {
      const current = await this.db.entries.get(id);
      if (!current) throw new AppError('That entry no longer exists.');
      const next: Entry = withNote({ ...current, ...patch, description: clean(patch.description ?? current.description) });
      const problem = validateEntry(next, await this.activeAccountIds());
      if (problem) throw new AppError(problem);
      await this.fundMustStayCovered((all) => all.map((e) => (e.id === id ? next : e)));
      await this.db.entries.put(next);
      return next;
    });
  }

  async softDelete(ids: string[]): Promise<void> {
    const at = new Date().toISOString();
    await this.db.transaction('rw', this.db.entries, async () => {
      await this.fundMustStayCovered((all) => all.map((e) => (ids.includes(e.id) ? { ...e, deletedAt: at } : e)));
      for (const id of ids) await this.db.entries.update(id, { deletedAt: at });
    });
  }

  async restore(ids: string[]): Promise<void> {
    await this.db.transaction('rw', this.db.entries, async () => {
      await this.fundMustStayCovered((all) => all.map((e) => (ids.includes(e.id) ? { ...e, deletedAt: undefined } : e)));
      for (const id of ids) await this.db.entries.update(id, { deletedAt: undefined });
    });
  }

  /** Remove entries for good. Used only to undo something that was just added. */
  async purge(ids: string[]): Promise<void> {
    await this.db.entries.bulkDelete(ids);
  }

  /* ---------- people, categories, rules ---------- */
  async findOrCreatePerson(name: string): Promise<Person> {
    const n = clean(name);
    if (!n) throw new AppError('Enter a name.');
    const existing = (await this.db.people.toArray()).find((p) => p.name.toLowerCase() === n.toLowerCase());
    if (existing) return existing;
    const person: Person = { id: uid(), name: n };
    await this.db.people.add(person);
    return person;
  }

  async setPersonReminder(personId: string, date: string | null): Promise<void> {
    await this.db.people.update(personId, { remindOn: date ?? undefined });
  }

  async createCategory(name: string, parentId?: string): Promise<Category> {
    const n = clean(name);
    if (!n) throw new AppError('Enter a name.');
    const all = await this.db.categories.toArray();
    if (parentId) {
      const parent = all.find((c) => c.id === parentId);
      if (!parent) throw new AppError('That main category no longer exists.');
      if (parent.parentId) throw new AppError('A subcategory cannot have its own subcategories.');
    }
    const clash = all.find((c) => c.name.toLowerCase() === n.toLowerCase() && c.parentId === parentId && !c.archived);
    if (clash) return clash;
    const cat: Category = { id: uid(), name: n, position: Math.max(-1, ...all.map((c) => c.position ?? 0)) + 1, ...(parentId ? { parentId } : {}) };
    await this.db.categories.add(cat);
    return cat;
  }

  async renameCategory(id: string, name: string): Promise<void> {
    const n = clean(name);
    if (!n) throw new AppError('Enter a name.');
    await this.db.categories.update(id, { name: n });
  }

  /** Merge one category into another: its entries move over, then it is archived. */
  async mergeCategory(fromId: string, intoId: string): Promise<void> {
    if (fromId === intoId) throw new AppError('Choose a different category.');
    await this.db.transaction('rw', [this.db.entries, this.db.categories, this.db.settings], async () => {
      for (const e of await this.db.entries.toArray()) if (e.categoryId === fromId) await this.db.entries.update(e.id, { categoryId: intoId });
      const kids = (await this.db.categories.toArray()).filter((c) => c.parentId === fromId);
      for (const k of kids) await this.db.categories.update(k.id, { parentId: intoId });
      await this.db.categories.update(fromId, { archived: true });
      const s = await this.getSettings();
      const rules = Object.fromEntries(Object.entries(s.rules).map(([k, v]) => [k, v === fromId ? intoId : v]));
      await this.saveSettings({ rules });
    });
  }

  async learnRule(keyword: string, categoryId: string): Promise<void> {
    const k = keyword.trim().toLowerCase();
    if (!k || k.length > 40) return;
    await this.updateSettings((s) => ({ rules: { ...s.rules, [k]: categoryId } }));
  }

  /* ---------- accounts ---------- */
  async addAccount(name: string, kind: AccountKind, openingBalance: Paise): Promise<Account> {
    const n = clean(name);
    if (!n) throw new AppError('Enter a name.');
    if (!Number.isSafeInteger(openingBalance)) throw new AppError('Enter a valid amount.');
    const position = Math.max(-1, ...(await this.db.accounts.toArray()).map((a) => a.position ?? 0)) + 1;
    const account: Account = { id: uid(), name: n, kind, openingBalance, position };
    await this.db.accounts.add(account);
    return account;
  }

  /** Rename an account or change its kind. Names stay different from each other among the accounts in use. */
  async updateAccount(id: string, patch: { name?: string; kind?: AccountKind }): Promise<void> {
    await this.db.transaction('rw', this.db.accounts, async () => {
      const a = await this.db.accounts.get(id);
      if (!a) throw new AppError('That account was not found.');
      const next: Partial<Account> = {};
      if (patch.name !== undefined) {
        const n = clean(patch.name);
        if (!n) throw new AppError('Enter a name.');
        const clash = (await this.db.accounts.toArray()).find((x) => x.id !== id && !x.archived && x.name.toLowerCase() === n.toLowerCase());
        if (clash) throw new AppError('You already have an account with that name.');
        next.name = n;
      }
      if (patch.kind !== undefined) next.kind = patch.kind;
      await this.db.accounts.update(id, next);
    });
  }

  /** Hide an account that is no longer used (its entries stay), or show it again. */
  async setAccountArchived(id: string, archived: boolean): Promise<void> {
    await this.db.transaction('rw', [this.db.accounts, this.db.recurring, this.db.settings], async () => {
      const all = await this.db.accounts.toArray();
      const a = all.find((x) => x.id === id);
      if (!a) throw new AppError('That account was not found.');
      if (archived) {
        if (!all.some((x) => x.id !== id && !x.archived && x.kind !== 'wallet')) throw new AppError('Keep at least one bank or cash account.');
        const using = (await this.db.recurring.toArray()).filter((r) => r.active && r.accountId === id);
        if (using.length) throw new AppError(`Move or remove its monthly payments first (${using.map((r) => r.name).join(', ')}).`);
      }
      await this.db.accounts.update(id, { archived });
      if (archived) {
        const fallback = all.find((x) => x.id !== id && !x.archived && x.kind !== 'wallet')?.id ?? '';
        await this.updateSettings((s) => ({
          ...(s.defaultAccountId === id ? { defaultAccountId: fallback } : {}),
          ...(s.fundAccountId === id ? { fundAccountId: '' } : {}),
        }));
      }
    });
  }

  /** Move an account's starting balance by `delta`, so the balance shown matches the bank without adding an entry. */
  async adjustOpeningBalance(accountId: string, delta: Paise): Promise<void> {
    if (!Number.isSafeInteger(delta)) throw new AppError('Enter a valid amount.');
    const a = await this.db.accounts.get(accountId);
    if (!a) throw new AppError('That account was not found.');
    await this.db.accounts.update(accountId, { openingBalance: a.openingBalance + delta });
  }

  async markBalanceChecked(accountId: string, date: string): Promise<void> {
    await this.updateSettings((s) => ({ balanceChecked: { ...s.balanceChecked, [accountId]: date } }));
  }

  /* ---------- recurring, seettu, fund ---------- */
  async saveRecurring(r: Recurring): Promise<void> {
    if (!clean(r.name)) throw new AppError('Enter a name.');
    if (!(r.dueDay >= 1 && r.dueDay <= 31)) throw new AppError('Choose a day from 1 to 31.');
    // A fixed payment needs an amount. (Removing or bringing back an existing one is always allowed.)
    if (r.active && !r.amountVaries && !(Number.isSafeInteger(r.defaultAmount) && r.defaultAmount > 0)) throw new AppError('Enter an amount above ₹0, or mark the amount as changing every month.');
    // A payment starts counting from the day it is created, so a due day earlier this month is not shown as overdue.
    // One that already exists keeps the start date it has.
    const existing = await this.db.recurring.get(r.id);
    const activeFrom = r.activeFrom ?? (existing ? existing.activeFrom : todayISO());
    await this.db.recurring.put({ ...r, name: clean(r.name), ...(activeFrom ? { activeFrom } : {}) });
  }

  /** Record one payment of a recurring item; for a seettu, also the family money that came in. */
  async recordRecurringPayment(p: RecurringPayment): Promise<Entry[]> {
    const r = await this.db.recurring.get(p.recurringId);
    if (!r) throw new AppError('That payment no longer exists.');
    const inputs: EntryInput[] = [];
    // A seettu instalment is spending, filed under the Seettu category when there is one.
    const seettuCategory = r.type === 'seettu_instalment' && !r.categoryId ? (await this.db.categories.toArray()).find((c) => c.name.toLowerCase() === 'seettu' && !c.parentId && !c.archived)?.id : undefined;
    if (r.type === 'seettu_instalment' && p.familySupport && p.familySupport.amount > 0) {
      if (p.familySupport.amount > p.amount) throw new AppError('Family support cannot be more than the instalment.');
      inputs.push({
        date: p.date, type: 'family_support', amount: p.familySupport.amount, accountId: r.accountId,
        description: 'Family support for seettu', source: 'recurring',
        ...(p.familySupport.personId ? { personId: p.familySupport.personId } : {}),
      });
    }
    if (p.othersShare && p.othersShare.amount > p.amount) throw new AppError('Their share cannot be more than the payment.');
    const shared = r.type !== 'seettu_instalment' && p.othersShare && p.othersShare.amount > 0 ? p.othersShare : undefined;
    inputs.push({
      date: p.date, type: r.type === 'seettu_instalment' ? 'seettu_instalment' : 'expense', amount: p.amount,
      accountId: r.accountId, description: r.name, recurringId: r.id, source: 'recurring',
      ...(r.categoryId ? { categoryId: r.categoryId } : seettuCategory ? { categoryId: seettuCategory } : {}),
      ...(shared ? { personId: shared.personId, othersShare: shared.amount } : {}),
    });
    return this.addEntries(inputs);
  }

  /** Delete everything on this phone. The caller must confirm with the user first. */
  async eraseAll(): Promise<void> {
    const { db } = this;
    await db.transaction('rw', [db.accounts, db.categories, db.people, db.entries, db.recurring, db.imports, db.settings], async () => {
      await Promise.all([db.accounts.clear(), db.categories.clear(), db.people.clear(), db.entries.clear(), db.recurring.clear(), db.imports.clear(), db.settings.clear()]);
    });
    log.info('data', 'All data erased');
  }

  async setAside(amount: Paise, date: string, release = false): Promise<Entry[]> {
    return this.addEntries([{ date, type: release ? 'fund_release' : 'set_aside', amount, description: release ? 'Taken from Emergency fund' : 'Added to Emergency fund' }]);
  }
}
