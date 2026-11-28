import { daysBetween } from '../domain/dates';
import { formatRupees } from './format';
import { live } from '../domain/ledger';
import type { AppCtx } from './app-context';

export interface Alert { id: string; title: string; sub: string; to: string }

/** In-app alerts for the four things the user chose (decision 17). Phone alerts while the app is closed need a native wrapper. */
export function computeAlerts(app: AppCtx, now = new Date()): Alert[] {
  const { settings: s, derived: d, peopleList, entries } = app;
  const out: Alert[] = [];
  if (s.reminders.lowSafe && d.safe.total < s.lowSafeThreshold) {
    out.push({ id: 'low', title: `Safe to spend is below ${formatRupees(s.lowSafeThreshold)}`, sub: `Low balance, ${formatRupees(d.safe.total)} left`, to: '/' });
  }
  if (s.reminders.due) {
    for (const i of d.due) {
      if (i.paid || i.daysUntil > 3) continue;
      const when = i.daysUntil < 0 ? `overdue by ${-i.daysUntil} day${i.daysUntil === -1 ? '' : 's'}` : i.daysUntil === 0 ? 'due today' : `due in ${i.daysUntil} day${i.daysUntil === 1 ? '' : 's'}`;
      out.push({ id: `due-${i.recurring.id}`, title: `${i.recurring.name} is ${when}`, sub: 'Payment due', to: '/upcoming' });
    }
  }
  if (s.reminders.owed) {
    for (const p of peopleList) {
      const bal = d.people[p.id] ?? 0;
      if (bal <= 0) continue;
      const firstLend = live(entries).filter((e) => e.type === 'lend' && e.personId === p.id).map((e) => e.date).sort()[0];
      const days = firstLend ? daysBetween(firstLend, d.today) : 0;
      const reminderReached = p.remindOn !== undefined && p.remindOn <= d.today;
      if (days >= 14 || reminderReached) {
        out.push({ id: `owed-${p.id}`, title: reminderReached ? `Reminder: ${p.name} owes you ${formatRupees(bal)}` : `${p.name} has owed you ${formatRupees(bal)} for ${days} days`, sub: 'Money owed', to: `/person/${p.id}` });
      }
    }
  }
  if (s.reminders.nothingLogged && now.getHours() >= 21 && !d.liveEntries.some((e) => e.date === d.today)) {
    out.push({ id: 'log', title: 'You haven’t logged anything today', sub: 'Reminder', to: '/add' });
  }
  return out;
}

export function backupIsStale(lastBackupAt: string | null, hasData: boolean, now = Date.now()): boolean {
  if (!hasData) return false;
  if (!lastBackupAt) return true;
  return now - new Date(lastBackupAt).getTime() > 7 * 86_400_000;
}
