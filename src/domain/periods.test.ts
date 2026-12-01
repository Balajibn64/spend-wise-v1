import type { Entry } from './model';
import { summarize } from './ledger';
import { currentPeriod, cycleStarts, fromKey, keyOf, midOf, periodOf, shiftPeriod, OPEN_END } from './periods';

let n = 0;
const e = (date: string, type: Entry['type'], amount: number, extra: Partial<Entry> = {}): Entry => ({ id: `e${++n}`, date, type, amount, accountId: 'a', description: '', createdAt: date, ...extra });
const salary = (date: string): Entry => e(date, 'income', 500_000, { isSalary: true });

describe('pay cycles', () => {
  it('start on salary entries only, and a salary soon after another is the same cycle', () => {
    const entries = [
      salary('2026-10-30'), salary('2026-11-30'),
      salary('2026-12-05'), // a second payment five days later: same cycle
      e('2026-11-15', 'income', 1000), // income that is not marked
      { ...salary('2026-09-30'), deletedAt: '2026-10-01' }, // deleted
      e('2026-11-20', 'expense', 100, { isSalary: true }), // only income can start one
    ];
    expect(cycleStarts(entries)).toEqual(['2026-10-30', '2026-11-30']);
  });

  it('the current cycle runs from the latest salary, named after the month it mostly covers', () => {
    const entries = [salary('2026-10-30'), salary('2026-11-30')];
    const p = currentPeriod('cycle', entries, '2026-12-01');
    expect(p).toMatchObject({ from: '2026-11-30', to: OPEN_END, label: 'December', cycle: true, range: 'since 30 Nov' });
    const before = shiftPeriod('cycle', entries, p, -1, '2026-12-01')!;
    expect(before).toMatchObject({ from: '2026-10-30', to: '2026-11-29', label: 'November', range: '30 Oct to 29 Nov' });
    expect(shiftPeriod('cycle', entries, p, 1, '2026-12-01')).toBeNull(); // nothing after the current cycle
  });

  it('counts a salary, and what is spent after it, in the same cycle, and what came before in the one before', () => {
    const entries = [
      salary('2026-10-30'), e('2026-11-10', 'expense', 40_000),
      e('2026-11-29', 'expense', 10_000), // the day before the next salary: still November
      salary('2026-11-30'), e('2026-11-30', 'expense', 20_000), e('2026-12-03', 'expense', 5_000),
    ];
    const dec = currentPeriod('cycle', entries, '2026-12-05');
    expect(summarize(entries, dec.from, dec.to)).toMatchObject({ income: 500_000, spent: 25_000 });
    const nov = shiftPeriod('cycle', entries, dec, -1, '2026-12-05')!;
    expect(summarize(entries, nov.from, nov.to)).toMatchObject({ income: 500_000, spent: 50_000 });
  });

  it('use the calendar month when that is chosen, and before any salary is marked', () => {
    const entries = [salary('2026-11-30')];
    expect(currentPeriod('calendar', entries, '2026-12-01')).toMatchObject({ from: '2026-12-01', to: '2026-12-31', label: 'December', cycle: false });
    expect(currentPeriod('cycle', [e('2026-11-02', 'expense', 100)], '2026-11-20')).toMatchObject({ from: '2026-11-01', to: '2026-11-30', cycle: false });
    // stepping through calendar months works in both directions
    const dec = currentPeriod('calendar', entries, '2026-12-01');
    expect(shiftPeriod('calendar', entries, dec, -1, '2026-12-01')).toMatchObject({ from: '2026-11-01', label: 'November' });
    expect(shiftPeriod('calendar', entries, dec, 1, '2026-12-01')).toMatchObject({ from: '2027-01-01' });
  });

  it('give days before the first salary a calendar month that stops where the first cycle begins', () => {
    const entries = [salary('2026-10-30')];
    expect(periodOf('cycle', entries, '2026-10-10', '2026-12-01')).toMatchObject({ from: '2026-10-01', to: '2026-10-29' });
    expect(periodOf('cycle', entries, '2026-09-10', '2026-12-01')).toMatchObject({ from: '2026-09-01', to: '2026-09-30' });
  });

  it('can be named in an address and read back', () => {
    const p = currentPeriod('cycle', [salary('2026-10-30'), salary('2026-11-30')], '2026-12-01');
    expect(fromKey(keyOf({ ...p, to: '2026-12-29' }))).toEqual({ from: '2026-11-30', to: '2026-12-29' });
    expect(fromKey('2026-11')).toBeNull();
  });

  it('switching how months are counted keeps the same named month', () => {
    const entries = [salary('2026-10-30'), salary('2026-11-30')];
    const nov = periodOf('cycle', entries, '2026-11-10', '2026-12-05'); // the cycle called November, 30 Oct to 29 Nov
    expect(nov.label).toBe('November');
    expect(periodOf('calendar', entries, midOf(nov), '2026-12-05')).toMatchObject({ label: 'November', from: '2026-11-01' }); // not October
    const calNov = periodOf('calendar', entries, '2026-11-20', '2026-12-05');
    expect(periodOf('cycle', entries, midOf(calNov), '2026-12-05')).toMatchObject({ label: 'November', from: '2026-10-30' });
    expect(periodOf('calendar', entries, midOf(currentPeriod('cycle', entries, '2026-12-01')), '2026-12-01').label).toBe('December');
  });
});
