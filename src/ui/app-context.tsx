import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { todayISO, type ISODate } from '../domain/dates';
import { currentPeriod, type Period } from '../domain/periods';
import { accountBalances, accountEffect, fundBalance, live, personBalances, safeToSpend, seettuNet, summarize, type PeriodSummary, type SafeToSpend } from '../domain/ledger';
import type { Account, Category, Entry, EntryType, Person, Recurring } from '../domain/model';
import type { EntryInput } from '../domain/validate';
import type { Paise } from '../domain/money';
import { dueItemsForMonth, stillToPay, type DueItem } from '../domain/recurring';
import type { ImportBatch } from '../data/db';
import { log } from '../data/logger';
import { AppError, type Repository } from '../data/repository';
import type { AppSettings } from '../data/settings';

export interface Toast { id: number; message: string; undo?: () => Promise<void>; error?: boolean }

/** Asked when a payment would take the Emergency fund's account below the fund. */
export interface FundDipAsk { accountName: string; after: Paise; fund: Paise; release: Paise }
export interface Move { type: EntryType; amount: Paise; accountId?: string; toAccountId?: string }

export interface Derived {
  today: ISODate;
  balances: Record<string, Paise>;
  people: Record<string, Paise>;
  due: DueItem[];
  safe: SafeToSpend;
  month: PeriodSummary;
  /** The days `month` covers: a pay cycle or a calendar month, by the Month view setting. */
  period: Period;
  fund: Paise;
  seettu: Paise;
  liveEntries: Entry[];
}

export interface AppCtx {
  repo: Repository;
  accounts: Account[];
  categories: Category[];
  peopleList: Person[];
  entries: Entry[];
  recurring: Recurring[];
  imports: ImportBatch[];
  settings: AppSettings;
  derived: Derived;
  toast: Toast | null;
  showToast: (message: string, undo?: () => Promise<void>) => void;
  dismissToast: () => void;
  /** Run an action; show a plain-language message if it fails instead of crashing. */
  run: <T>(action: () => Promise<T>) => Promise<T | undefined>;
  /** Before saving money that leaves an account: if it would dip into the Emergency fund, ask. Gives the extra entries to save with it (none, or taking the used part out of the fund), or null if the user cancelled. */
  confirmFundDip: (moves: Move[]) => Promise<EntryInput[] | null>;
  fundDip: FundDipAsk | null;
  answerFundDip: (choice: 'release' | 'keep' | 'cancel') => void;
}

const byPosition = (a: { position?: number; name: string }, b: { position?: number; name: string }): number =>
  (a.position ?? 9999) - (b.position ?? 9999) || a.name.localeCompare(b.name);

let toastSeq = 0;
const Ctx = createContext<AppCtx | null>(null);
export const useApp = (): AppCtx => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp must be used inside AppProvider');
  return c;
};

function useToday(): ISODate {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const check = (): void => setToday(todayISO());
    const t = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
  return today;
}

interface DipState { accounts: Account[]; fundAccountId: string; balances: Record<string, Paise>; fund: Paise; today: ISODate }

/** Holds the question about dipping into the fund, and the waiting caller's answer. Kept outside React state so the answer can resolve a promise. */
function createFundDipAsker(setAsk: (a: FundDipAsk | null) => void): {
  update: (s: DipState) => void; confirm: (moves: Move[]) => Promise<EntryInput[] | null>; answer: (choice: 'release' | 'keep' | 'cancel') => void;
} {
  let state: DipState | null = null;
  let waiting: { resolve: (v: EntryInput[] | null) => void; release: EntryInput } | null = null;
  return {
    update: (s) => { state = s; },
    confirm: (moves) => {
      if (!state || state.fund <= 0) return Promise.resolve([]);
      const { accounts: accs, fundAccountId, balances, fund, today: day } = state;
      const acct = accs.find((x) => x.id === fundAccountId && !x.archived);
      if (!acct) return Promise.resolve([]);
      const net = moves.reduce((sum, m) => sum + accountEffect({ id: '', createdAt: '', date: day, description: '', ...m } as Entry, acct.id), 0);
      const after = (balances[acct.id] ?? 0) + net;
      if (net >= 0 || after >= fund) return Promise.resolve([]);
      const release = Math.min(-net, fund - Math.max(after, 0));
      return new Promise((resolve) => {
        waiting?.resolve(null);
        waiting = { resolve, release: { date: day, type: 'fund_release', amount: release, description: 'Used from Emergency fund' } };
        setAsk({ accountName: acct.name, after, fund, release });
      });
    },
    answer: (choice) => {
      const w = waiting; waiting = null; setAsk(null);
      w?.resolve(choice === 'cancel' ? null : choice === 'release' ? [w.release] : []);
    },
  };
}

export function AppProvider({ repo, children }: { repo: Repository; children: ReactNode }): ReactNode {
  const accounts = useLiveQuery(async () => (await repo.db.accounts.toArray()).sort(byPosition), [repo]);
  const categories = useLiveQuery(async () => (await repo.db.categories.toArray()).sort(byPosition), [repo]);
  const peopleList = useLiveQuery(async () => (await repo.db.people.toArray()).sort((a, b) => a.name.localeCompare(b.name)), [repo]);
  const entries = useLiveQuery(() => repo.db.entries.toArray(), [repo]);
  const recurring = useLiveQuery(() => repo.db.recurring.toArray(), [repo]);
  const imports = useLiveQuery(() => repo.db.imports.toArray(), [repo]);
  const settings = useLiveQuery(() => repo.getSettings(), [repo]);
  const today = useToday();
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), toast.error ? 6000 : 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const dismissToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((message: string, undo?: () => Promise<void>) => {
    setToast({ id: ++toastSeq, message, ...(undo ? { undo } : {}) });
  }, []);
  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await action();
    } catch (e) {
      if (e instanceof AppError) setToast({ id: ++toastSeq, message: e.message, error: true });
      else {
        log.error('action', e);
        setToast({ id: ++toastSeq, message: 'Something went wrong. Nothing was changed. Please try again.', error: true });
      }
      return undefined;
    }
  }, []);

  useEffect(() => { void repo.addNewStarterCategories().catch((e: unknown) => log.error('categories', e)); }, [repo]);
  const [fundDip, setFundDip] = useState<FundDipAsk | null>(null);
  const [dip] = useState(() => createFundDipAsker(setFundDip));
  const ready = accounts && categories && peopleList && entries && recurring && imports && settings;
  const derived = useMemo<Derived | null>(() => {
    if (!ready) return null;
    const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
    const due = dueItemsForMonth(recurring, entries, y, m, today);
    const period = currentPeriod(settings.monthView, entries, today);
    return {
      today, due, liveEntries: live(entries),
      balances: accountBalances(accounts, entries),
      people: personBalances(entries),
      safe: safeToSpend(accounts, entries, stillToPay(due)),
      month: summarize(entries, period.from, period.to),
      period,
      fund: fundBalance(entries),
      seettu: seettuNet(entries),
    };
  }, [ready, accounts, entries, recurring, today, settings]);

  useEffect(() => {
    if (accounts && settings && derived) dip.update({ accounts, fundAccountId: settings.fundAccountId, balances: derived.balances, fund: derived.fund, today: derived.today });
  });

  const value = useMemo<AppCtx | null>(() => {
    if (!ready || !derived) return null;
    return { repo, accounts, categories, peopleList, entries, recurring, imports, settings, derived, toast, showToast, dismissToast, run, confirmFundDip: dip.confirm, fundDip, answerFundDip: dip.answer };
  }, [ready, derived, repo, accounts, categories, peopleList, entries, recurring, imports, settings, toast, showToast, dismissToast, run, dip, fundDip]);

  if (!value) return <div className="app"><div className="loading">Opening…</div></div>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
