import { addDays, daysBetween, fromISO, monthRange, type ISODate } from './dates';
import { live } from './ledger';
import type { Entry } from './model';

export type MonthView = 'cycle' | 'calendar';

/** A stretch of days the monthly figures cover: a calendar month, or a pay cycle that starts on a salary. */
export interface Period {
  from: ISODate;
  to: ISODate;
  /** The month it mostly covers, as a name: "December". */
  label: string;
  /** The dates, when they are not simply a calendar month: "30 Nov to 29 Dec". */
  range: string | null;
  /** True for a pay cycle. */
  cycle: boolean;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const OPEN_END: ISODate = '9999-12-31';
export const OPEN_START: ISODate = '0000-01-01';
/** A salary less than this many days after the last one is the same cycle (a bonus, a second payment), not a new one. */
export const MIN_CYCLE_DAYS = 20;

/** The days a new pay cycle starts on: salary entries, with any that fall too close to the one before left out. */
export function cycleStarts(entries: Entry[]): ISODate[] {
  const dates = [...new Set(live(entries).filter((e) => e.type === 'income' && e.isSalary).map((e) => e.date))].sort();
  const starts: ISODate[] = [];
  for (const d of dates) if (!starts.length || daysBetween(starts[starts.length - 1] as ISODate, d) >= MIN_CYCLE_DAYS) starts.push(d);
  return starts;
}

const short = (d: ISODate): string => { const x = fromISO(d); return `${x.getDate()} ${SHORT[x.getMonth()]}`; };

export function calendarPeriod(year: number, month1to12: number, today: ISODate): Period {
  const { from, to } = monthRange(year, month1to12);
  const sameYear = year === Number(today.slice(0, 4));
  return { from, to, label: `${MONTHS[month1to12 - 1]}${sameYear ? '' : ` ${year}`}`, range: null, cycle: false };
}

/** Name a cycle after the month most of it falls in. */
function cycleLabel(from: ISODate, to: ISODate, today: ISODate): string {
  // A cycle still going is expected to last about a month, so it is named after the month it will mostly cover.
  const last = to === OPEN_END ? addDays(from, 29) : to;
  const mid = addDays(from, Math.floor(Math.max(0, daysBetween(from, last)) / 2));
  const [y, m] = [Number(mid.slice(0, 4)), Number(mid.slice(5, 7))];
  return `${MONTHS[m - 1]}${y === Number(today.slice(0, 4)) ? '' : ` ${y}`}`;
}

function makeCycle(from: ISODate, to: ISODate, today: ISODate): Period {
  const open = to === OPEN_END;
  return { from, to, label: cycleLabel(from, to, today), range: open ? `since ${short(from)}` : `${short(from)} to ${short(to)}`, cycle: true };
}

/** All the pay cycles there are, oldest first, with one before the first salary when there is earlier data. */
export function cycles(entries: Entry[], today: ISODate): Period[] {
  const starts = cycleStarts(entries);
  const out: Period[] = [];
  starts.forEach((s, i) => out.push(makeCycle(s, i + 1 < starts.length ? addDays(starts[i + 1] as ISODate, -1) : OPEN_END, today)));
  return out;
}

/** The period that contains `date`: calendar month, or the pay cycle (falling back to the calendar month before any salary is marked). */
export function periodOf(view: MonthView, entries: Entry[], date: ISODate, today: ISODate): Period {
  const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
  if (view === 'calendar') return calendarPeriod(y, m, today);
  const all = cycles(entries, today);
  const hit = all.find((p) => date >= p.from && date <= p.to);
  if (hit) return hit;
  // Before the first salary: the days before it, shown as calendar months, so older entries still have somewhere to be.
  const first = all[0];
  if (first && date < first.from) {
    const cal = calendarPeriod(y, m, today);
    return { ...cal, to: cal.to < first.from ? cal.to : addDays(first.from, -1) };
  }
  return calendarPeriod(y, m, today);
}

export function currentPeriod(view: MonthView, entries: Entry[], today: ISODate): Period {
  return periodOf(view, entries, today, today);
}

/** The period before (-1) or after (+1). A pay cycle cannot be followed past the current one. Returns null when there is none. */
export function shiftPeriod(view: MonthView, entries: Entry[], p: Period, delta: -1 | 1, today: ISODate): Period | null {
  if (!p.cycle && view === 'calendar') {
    const d = new Date(Number(p.from.slice(0, 4)), Number(p.from.slice(5, 7)) - 1 + delta, 1);
    return calendarPeriod(d.getFullYear(), d.getMonth() + 1, today);
  }
  const target = delta < 0 ? addDays(p.from, -1) : p.to === OPEN_END ? null : addDays(p.to, 1);
  if (target === null) return null;
  return periodOf(view, entries, target, today);
}

/** True when the period contains `today`, so there is nothing later to go to. */
export const isCurrent = (p: Period, today: ISODate): boolean => today >= p.from && today <= p.to;

/**
 * A day in the middle of the period. Remembering this, and not the first day, keeps the same named month when the way months are
 * counted is switched: the cycle named "November" (30 Oct to 29 Nov) becomes the calendar November, not October.
 */
export const midOf = (p: Period): ISODate => addDays(p.from, Math.floor((p.to === OPEN_END ? 29 : Math.min(29, daysBetween(p.from, p.to))) / 2));
export const keyOf = (p: Period): string => `${p.from}_${p.to}`;
export const fromKey = (key: string): { from: ISODate; to: ISODate } | null => {
  const [a, b] = key.split('_');
  return a && b && /^\d{4}-\d{2}-\d{2}$/.test(a) && /^\d{4}-\d{2}-\d{2}$/.test(b) ? { from: a, to: b } : null;
};
