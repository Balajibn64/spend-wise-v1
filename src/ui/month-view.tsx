import type { ReactNode } from 'react';
import { calendarPeriod, currentPeriod, cycleStarts, type MonthView } from '../domain/periods';
import { useApp } from './app-context';
import { Icon } from './icons';
import { Sheet } from './components';

/** Choose how monthly figures are counted. One tap on a choice saves it and closes the sheet. */
export function MonthViewSheet({ onClose }: { onClose: () => void }): ReactNode {
  const { settings, entries, derived, repo, run } = useApp();
  const hasSalary = cycleStarts(entries).length > 0;
  const cycle = currentPeriod('cycle', entries, derived.today);
  const cal = calendarPeriod(Number(derived.today.slice(0, 4)), Number(derived.today.slice(5, 7)), derived.today);
  const choose = (value: MonthView): void => {
    onClose();
    if (value !== settings.monthView) void run(() => repo.saveSettings({ monthView: value }));
  };
  const option = (value: MonthView, title: string, sub: string): ReactNode => (
    <button type="button" role="radio" aria-checked={settings.monthView === value} className="row tap" onClick={() => choose(value)}>
      <span>{title}<span className="sub">{sub}</span></span>
      <span className="chev" aria-hidden="true">{settings.monthView === value ? Icon.check : null}</span>
    </button>
  );
  return (
    <Sheet title="How months are counted" onClose={onClose}>
      <div className="rows" role="radiogroup" aria-label="How months are counted" style={{ marginTop: 10 }}>
        {option('cycle', 'Pay cycle', hasSalary ? `From one salary to the next. Now: ${cycle.range ?? cycle.label}` : 'From one salary to the next. No salary is marked yet')}
        {option('calendar', 'Calendar month', `The 1st to the last day. Now: 1 to ${Number(cal.to.slice(8, 10))} ${cal.label}`)}
      </div>
      {!hasSalary && <div className="cap" style={{ marginTop: 12 }}>Until a salary is marked, months are counted by the calendar. Open an income entry, tap Edit, and switch on “This is my salary”.</div>}
      {hasSalary && <div className="cap" style={{ marginTop: 12 }}>A salary less than 20 days after the last one is treated as part of the same cycle. Safe to spend and balances never depend on this.</div>}
    </Sheet>
  );
}
