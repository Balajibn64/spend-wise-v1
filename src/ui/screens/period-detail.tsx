import { useMemo, useState, type ReactNode } from 'react';
import { incomeBySource, incomeOf, incomeSourceOf, spendingByCategory, spendingOf, summarize, type CategoryTotal } from '../../domain/ledger';
import { fromKey, keyOf } from '../../domain/periods';
import { useApp } from '../app-context';
import { BottomNav, Empty, Screen, TxnRow } from '../components';
import { dayLabel, formatRupees } from '../format';
import { Icon } from '../icons';
import { categoryLook, entryLook } from '../look';
import type { Nav } from '../router';
import { MonthNav } from '../month-nav';
import { MonthViewSheet } from '../month-view';
import { Pie, usePeriod } from './insights';

/**
 * Everything that was spent, or everything that came in, in one period: the same ring and list as Insights, and under it the
 * entries themselves. Tap a slice and its button to look at just that part.
 */
export function PeriodDetail({ nav, kind, periodKey }: { nav: Nav; kind: 'spent' | 'income'; periodKey: string }): ReactNode {
  const { derived: d, entries, categories, accounts } = useApp();
  const spent = kind === 'spent';
  const { period, shift, canNext } = usePeriod(fromKey(periodKey)?.from);
  const { from, to } = period;
  const [picking, setPicking] = useState(false);
  const [only, setOnly] = useState<{ key: string; name: string } | null>(null);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c] as const)), [categories]);

  // The group an entry falls in, the same way the ring groups it.
  const groupOf = (e: (typeof entries)[number]): string => {
    if (!spent) return incomeSourceOf(e).key;
    const cat = byId.get(e.categoryId ?? '') ?? byId.get(e.type === 'seettu_instalment' ? 'seettu' : 'other');
    return (cat?.parentId ? byId.get(cat.parentId) ?? cat : cat)?.id ?? '';
  };
  const rows: CategoryTotal[] = useMemo(() => (spent
    ? spendingByCategory(entries, categories, from, to)
    : incomeBySource(entries, from, to).map((r) => ({ categoryId: r.key, name: r.name, total: r.total, children: [] }))), [spent, entries, categories, from, to]);
  const total = rows.reduce((n, r) => n + r.total, 0);
  const sum = useMemo(() => summarize(entries, from, to), [entries, from, to]);
  const list = d.liveEntries
    .filter((e) => e.date >= from && e.date <= to && (spent ? spendingOf(e) : incomeOf(e)) > 0)
    .filter((e) => !only || groupOf(e) === only.key)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const days = [...new Set(list.map((e) => e.date))];
  const lookOf = (r: CategoryTotal) => {
    if (spent) return categoryLook(categories.find((c) => c.id === r.categoryId), categories);
    const sample = d.liveEntries.find((e) => incomeSourceOf(e).key === r.categoryId && incomeOf(e) > 0);
    return sample ? entryLook(sample, categories) : { hue: 'teal' as const, icon: Icon.cash };
  };
  const title = spent ? 'Spent' : 'Income';

  return (
    <>
      <Screen>
        <div className="topbar"><h1 className="t-screen">{title}</h1>
          <MonthNav period={period} canNext={canNext} onShift={(n) => { setOnly(null); shift(n); }} onPick={() => setPicking(true)} />
        </div>
        <div className="tiles">
          <button type="button" className={`tile spent tap${spent ? ' on' : ''}`} aria-pressed={spent} aria-label={`Spent ${formatRupees(sum.spent)}. Show what was spent`} onClick={() => nav.replace(`/spent/${keyOf(period)}`)}><span className="cap">Spent</span><div className="t-amount-lg">{formatRupees(sum.spent)}</div></button>
          <button type="button" className={`tile income tap${spent ? '' : ' on'}`} aria-pressed={!spent} aria-label={`Income ${formatRupees(sum.income)}. Show what came in`} onClick={() => nav.replace(`/income/${keyOf(period)}`)}><span className="cap">Income</span><div className="t-amount-lg">{formatRupees(sum.income)}</div></button>
        </div>
        {period.range && <div className="cap" aria-label="Dates covered" style={{ marginTop: 12 }}>{period.range}</div>}
        {rows.length === 0
          ? <Empty title={spent ? 'Nothing spent' : 'Nothing received'} hint={spent ? 'No spending is recorded for these days yet.' : 'No income is recorded for these days yet.'} />
          : (
            <>
              <div className="sect" style={{ marginTop: 12 }}>
                <Pie rows={rows} total={total || 1} month={period.label} kind={spent ? 'Spent' : 'Income'} lookOf={lookOf}
                  onPick={(r) => { setOnly({ key: r.categoryId, name: r.name }); document.getElementById('period-entries')?.scrollIntoView?.({ block: 'start' }); }}
                  pickText={(name) => `Show only ${name}`} />
              </div>
              <div className="sect" id="period-entries">
                <div className="sect-h"><h2 className="t-title">{spent ? 'Spending' : 'Income'}, {list.length} {list.length === 1 ? 'entry' : 'entries'}</h2></div>
                {only && <button type="button" className="chip on" style={{ marginBottom: 10 }} aria-label={`Showing only ${only.name}. Show all`} onClick={() => setOnly(null)}>{only.name}<span aria-hidden="true">{Icon.close}</span></button>}
                {days.map((day) => (
                  <div key={day}>
                    <div className="day">{dayLabel(day, d.today)}</div>
                    <div className="group">{list.filter((e) => e.date === day).map((e) => (
                      <TxnRow key={e.id} e={e} accounts={accounts} categories={categories} onClick={() => nav.go(`/entry/${e.id}`)} />
                    ))}</div>
                  </div>
                ))}
                <div className="cap" style={{ marginTop: 12 }}>Total {formatRupees(total)}</div>
              </div>
            </>
          )}
      </Screen>
      <BottomNav selected="/insights" />
      {picking && <MonthViewSheet onClose={() => setPicking(false)} />}
    </>
  );
}
