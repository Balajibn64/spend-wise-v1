import type { Paise } from '../domain/money';

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  textScale: 1 | 1.15 | 1.3;
  voiceEnabled: boolean;
  defaultAccountId: string;
  reminders: { due: boolean; owed: boolean; nothingLogged: boolean; lowSafe: boolean };
  lowSafeThreshold: Paise;
  weeklyBackup: boolean;
  lastBackupAt: string | null;
  onboardingDone: boolean;
  /** Words taught by the user: keyword (lower case) to category id. */
  rules: Record<string, string>;
  /** The Emergency fund target and the monthly saving target. */
  fundTarget: Paise;
  monthlySavingTarget: Paise;
  /** The account the Emergency fund is kept in. Empty when the user has not chosen one. */
  fundAccountId: string;
  /** Which version of the starter category list this phone has been given. */
  categoriesVersion: number;
  /** When each account's balance was last matched with the bank (ISO date). */
  balanceChecked: Record<string, string>;
  /** How monthly figures are counted: from each salary to the next, or by calendar month. */
  monthView: 'cycle' | 'calendar';
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  textScale: 1,
  voiceEnabled: true,
  defaultAccountId: '',
  reminders: { due: true, owed: true, nothingLogged: true, lowSafe: true },
  lowSafeThreshold: 100_000,
  weeklyBackup: true,
  lastBackupAt: null,
  onboardingDone: false,
  rules: {},
  fundTarget: 1_000_000,
  monthlySavingTarget: 300_000,
  fundAccountId: '',
  categoriesVersion: 1,
  balanceChecked: {},
  monthView: 'cycle',
};

const SCALES = [1, 1.15, 1.3] as const;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Turn whatever was stored (possibly old or damaged) into valid settings. */
export function sanitizeSettings(raw: unknown): AppSettings {
  const s = isObj(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  const r = isObj(s.reminders) ? s.reminders : {};
  const bool = (v: unknown, fb: boolean): boolean => (typeof v === 'boolean' ? v : fb);
  const amount = (v: unknown, fb: number): number => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : fb);
  const strMap = (v: unknown): Record<string, string> =>
    isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as Record<string, string> : {};
  return {
    theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'system' ? s.theme : d.theme,
    textScale: (SCALES as readonly unknown[]).includes(s.textScale) ? (s.textScale as AppSettings['textScale']) : d.textScale,
    voiceEnabled: bool(s.voiceEnabled, d.voiceEnabled),
    defaultAccountId: typeof s.defaultAccountId === 'string' ? s.defaultAccountId : d.defaultAccountId,
    reminders: {
      due: bool(r.due, true), owed: bool(r.owed, true), nothingLogged: bool(r.nothingLogged, true), lowSafe: bool(r.lowSafe, true),
    },
    lowSafeThreshold: amount(s.lowSafeThreshold, d.lowSafeThreshold),
    weeklyBackup: bool(s.weeklyBackup, d.weeklyBackup),
    lastBackupAt: typeof s.lastBackupAt === 'string' ? s.lastBackupAt : null,
    onboardingDone: bool(s.onboardingDone, false),
    rules: strMap(s.rules),
    fundTarget: amount(s.fundTarget, d.fundTarget),
    monthlySavingTarget: amount(s.monthlySavingTarget, d.monthlySavingTarget),
    fundAccountId: typeof s.fundAccountId === 'string' ? s.fundAccountId : d.fundAccountId,
    categoriesVersion: Number.isSafeInteger(s.categoriesVersion) ? (s.categoriesVersion as number) : d.categoriesVersion,
    balanceChecked: strMap(s.balanceChecked),
    monthView: s.monthView === 'calendar' ? 'calendar' : 'cycle',
  };
}
