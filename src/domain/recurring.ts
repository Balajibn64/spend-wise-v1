import type { ISODate } from './dates';
import { daysBetween, daysInMonth, monthRange } from './dates';
import { live } from './ledger';
import type { Entry, Recurring } from './model';
import type { Paise } from './money';

export interface DueItem {
  recurring: Recurring;
  dueDate: ISODate;
  /** What it is expected to cost the user this month. */
  amount: Paise;
  paid: boolean;
  paidOn?: ISODate;
  /** Negative when overdue. */
  daysUntil: number;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Payments of a recurring item that were actually recorded (not deleted). */
export function paymentsMade(recurringId: string, entries: Entry[]): Entry[] {
  return live(entries).filter((e) => e.recurringId === recurringId);
}

/** The recurring items that fall in a month, and whether each is already paid. */
export function dueItemsForMonth(
  recurrings: Recurring[],
  entries: Entry[],
  year: number,
  month1to12: number,
  today: ISODate,
): DueItem[] {
  const { from, to } = monthRange(year, month1to12);
  const items: DueItem[] = [];
  for (const r of recurrings) {
    if (!r.active) continue;
    const payments = paymentsMade(r.id, entries);
    const thisMonth = payments.find((e) => e.date >= from && e.date <= to);
    if (!thisMonth && r.endAfterPayments !== undefined && r.endAfterPayments !== null && payments.length >= r.endAfterPayments) continue;
    const day = Math.min(r.dueDay, daysInMonth(year, month1to12));
    const dueDate = `${year}-${pad(month1to12)}-${pad(day)}`;
    if (r.activeFrom && dueDate < r.activeFrom && !thisMonth) continue;
    items.push({
      recurring: r,
      dueDate,
      amount: r.defaultAmount,
      paid: Boolean(thisMonth),
      paidOn: thisMonth?.date,
      daysUntil: daysBetween(today, dueDate),
    });
  }
  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** What is still to be paid this month, which is subtracted in safe-to-spend. */
export function stillToPay(items: DueItem[]): Paise {
  return items.filter((i) => !i.paid).reduce((sum, i) => sum + i.amount, 0);
}
