import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { monthRange } from '../../domain/dates';
import { spendingByCategory, summarize, type CategoryTotal } from '../../domain/ledger';
import { formatRupees, MONTH_NAMES } from '../format';
import { useApp } from '../app-context';
import { Back, BottomNav, Empty, Screen, TxnRow } from '../components';
import { Icon } from '../icons';
import { useCountUp } from '../motion';
import { Coin, categoryLook, hueFg, type Hue, type Look } from '../look';
import type { Nav } from '../router';

function useMonth(today: string): { y: number; m: number; label: string; shift: (n: number) => void } {
  const [[y, m], set] = useState<[number, number]>([Number(today.slice(0, 4)), Number(today.slice(5, 7))]);
  return { y, m, label: `${MONTH_NAMES[m - 1]}${y !== Number(today.slice(0, 4)) ? ` ${y}` : ''}`, shift: (n) => { const d = new Date(y, m - 1 + n, 1); set([d.getFullYear(), d.getMonth() + 1]); } };
}

type View = 'bars' | 'pie';
const MAX_SLICES = 6;

/* Neighbouring slices must never look alike, so slices take their colour from their rank, in this order, not from the category. */
const SLICE_HUES: Hue[] = ['peacock', 'marigold', 'magenta', 'teal', 'indigo', 'orange', 'plum'];
const R = 56, C = 2 * Math.PI * R;

/** The month's spending as a ring that draws itself. Tap a slice or its row to read it in the middle. Categories past the sixth are folded into one grey slice so the list stays short. */
function Pie({ rows, total, month, lookOf, onPick }: { rows: CategoryTotal[]; total: number; month: string; lookOf: (r: CategoryTotal) => Look; onPick: (r: CategoryTotal) => void }): ReactNode {
  const [sel, setSel] = useState<string | null>(null);
  const shown = rows.slice(0, MAX_SLICES);
  const rest = rows.slice(MAX_SLICES).reduce((n, r) => n + r.total, 0);
  const slices = [
    ...shown.map((r, i) => ({ key: r.categoryId, name: r.name, value: r.total, hue: SLICE_HUES[i % SLICE_HUES.length] as Hue | null, icon: lookOf(r).icon, row: r as CategoryTotal | null })),
    ...(rest > 0 ? [{ key: 'rest', name: 'Everything else', value: rest, hue: null as Hue | null, icon: Icon.more, row: null as CategoryTotal | null }] : []),
  ];
  const starts = slices.reduce<number[]>((acc, sl, i) => [...acc, (acc[i] ?? 0) + sl.value / total], [0]);
  const chosen = slices.find((sl) => sl.key === sel) ?? null;
  const middle = useCountUp(chosen ? chosen.value : total, 500);
  const pick = (key: string): void => setSel((now) => (now === key ? null : key));
  return (
    <>
      <div className="card donut-card">
        <div className="donut-wrap">
          <svg className="donut" viewBox="0 0 160 160" role="img" aria-label={`Spending by category: ${slices.map((sl) => `${sl.name} ${Math.round((sl.value / total) * 100)} percent`).join(', ')}`}>
            <circle className="donut-track" cx="80" cy="80" r={R} />
            {slices.map((sl, i) => (
              <circle key={sl.key} cx="80" cy="80" r={R} transform="rotate(-90 80 80)" stroke={sl.hue ? `var(--c-${sl.hue})` : 'var(--muted)'}
                className={`slice${sel === sl.key ? ' on' : ''}${sel && sel !== sl.key ? ' dim' : ''}`}
                style={{ '--len': Math.max(0, (sl.value / total) * C - (slices.length > 1 ? 2.5 : 0)), '--c': C, '--d': `${i * 0.08}s` } as CSSProperties}
                strokeDashoffset={-(starts[i] ?? 0) * C} onClick={() => pick(sl.key)} />
            ))}
          </svg>
          <div className="donut-mid" aria-live="polite">
            <span className="cap">{chosen ? chosen.name : `Spent in ${month}`}</span>
            <b className="fig">{formatRupees(middle)}</b>
            <span className="cap">{chosen ? `${Math.round((chosen.value / total) * 100)}% of spending` : `${slices.length} ${slices.length === 1 ? 'category' : 'categories'}`}</span>
          </div>
        </div>
        {chosen?.row && <button type="button" className="btn quiet seeall" onClick={() => onPick(chosen.row as CategoryTotal)}>See {chosen.name} entries {Icon.next}</button>}
      </div>
      <div className="group">
        {slices.map((sl) => (
          <button key={sl.key} type="button" className={`pierow${sel === sl.key ? ' on' : ''}`} aria-pressed={sel === sl.key} onClick={() => pick(sl.key)}>
            <span className={`coin ${sl.hue ? `c-${sl.hue}` : 'rest'}`} aria-hidden="true">{sl.icon}</span>
            <span className="grow"><b className="w6">{sl.name}</b><span className="sub">{formatRupees(sl.value)}</span></span>
            <span className={`share${sl.hue ? ` c-${sl.hue}` : ''}`}>{Math.round((sl.value / total) * 100)}%</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function Insights({ nav }: { nav: Nav }): ReactNode {
  const { derived, entries, categories } = useApp();
  const { y, m, label, shift } = useMonth(derived.today);
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<View>('bars');
  const { from, to } = monthRange(y, m);
  const sum = useMemo(() => summarize(entries, from, to), [entries, from, to]);
  const cats = useMemo(() => spendingByCategory(entries, categories, from, to), [entries, categories, from, to]);
  const lookOf = (r: CategoryTotal) => categoryLook(categories.find((c) => c.id === r.categoryId), categories);
  const goTo = (r: CategoryTotal): void => nav.go(`/category/${r.categoryId}/${y}-${m}`);
  return (
    <>
      <Screen>
        <div className="topbar"><h1 className="t-screen">Insights</h1>
          <span className="month-nav"><button type="button" aria-label="Previous month" onClick={() => shift(-1)}>{Icon.back}</button><span>{label}</span><button type="button" aria-label="Next month" onClick={() => shift(1)}>{Icon.next}</button></span>
        </div>
        <div className="tiles">
          <div className="tile spent"><span className="cap">Spent</span><div className="t-amount-lg">{formatRupees(sum.spent)}</div></div>
          <div className="tile saved"><span className="cap">Saved</span><div className="t-amount-lg">{formatRupees(sum.saved)}</div></div>
        </div>
        {cats[0] && sum.spent > 0 && <div className="insight">{Icon.sparkle}<span>{cats[0].name} is {Math.round((cats[0].total / sum.spent) * 100)}% of what you spent.</span></div>}
        <div className="sect">
          <div className="sect-h"><h2 className="t-title">Where it went</h2></div>
          {cats.length === 0 ? <Empty title="Nothing spent" hint="No spending is recorded for this month yet." /> : (
            <>
              <div className="seg" role="group" aria-label="Chart style" style={{ marginBottom: 12 }}>
                <button type="button" className={view === 'bars' ? 'on' : ''} aria-pressed={view === 'bars'} onClick={() => setView('bars')}>Bars</button>
                <button type="button" className={view === 'pie' ? 'on' : ''} aria-pressed={view === 'pie'} onClick={() => setView('pie')}>Pie</button>
              </div>
              {view === 'pie' ? <Pie rows={cats} total={sum.spent || 1} month={label} lookOf={lookOf} onPick={goTo} /> : (
                <div className="group">
                  {cats.map((c) => (
                    <div key={c.categoryId}>
                      <div className="cat-row">
                        <button type="button" className="body" style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minHeight: 44 }} aria-expanded={c.children.length ? open === c.categoryId : undefined}
                          onClick={() => (c.children.length ? setOpen(open === c.categoryId ? null : c.categoryId) : goTo(c))}>
                          <Coin look={lookOf(c)} />
                          <span style={{ flex: 1 }}><b className="w6">{c.name}</b><span className="sub">{Math.round((c.total / (sum.spent || 1)) * 100)}% of spending{c.children.length ? `, ${c.children.length} inside` : ''}</span></span>
                        </button>
                        <button type="button" className="amt" style={{ minHeight: 44 }} aria-label={`${c.name}, ${formatRupees(c.total)}, see entries`} onClick={() => goTo(c)}>{formatRupees(c.total)}<span className="chev">{Icon.next}</span></button>
                      </div>
                      <div className="cat-bar"><span className="bar thin" style={{ color: hueFg(lookOf(c).hue) }} aria-hidden="true"><i style={{ width: `${Math.max(2, Math.round((c.total / (sum.spent || 1)) * 100))}%` }} /></span></div>
                      {open === c.categoryId && c.children.map((k) => <div className="cat-sub" key={k.categoryId}><span>{k.name}</span><span>{formatRupees(k.total)}</span></div>)}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          <div className="cap" style={{ marginTop: 14 }}>Only real spending is counted. Moving money between your accounts, seettu, family money passing through and lending are not spending, so they are left out.</div>
        </div>
      </Screen>
      <BottomNav selected="/insights" />
    </>
  );
}

export function CategoryDetail({ nav, id, month }: { nav: Nav; id: string; month?: string }): ReactNode {
  const { derived, entries, categories, accounts } = useApp();
  const [y, m] = (month ?? derived.today.slice(0, 7)).split('-').map(Number) as [number, number];
  const { from, to } = monthRange(y, m);
  const cat = categories.find((c) => c.id === id);
  const row = spendingByCategory(entries, categories, from, to).find((c) => c.categoryId === id);
  const total = summarize(entries, from, to).spent;
  const ids = new Set([id, ...categories.filter((c) => c.parentId === id).map((c) => c.id)]);
  const list = derived.liveEntries.filter((e) => e.type === 'expense' && e.date >= from && e.date <= to && ids.has(e.categoryId ?? '')).sort((a, b) => b.date.localeCompare(a.date));
  if (!cat) return <><Screen><Back nav={nav} label="Insights" to="/insights" /><Empty title="Category not found" hint="It may have been removed." /></Screen><BottomNav selected="/insights" /></>;
  const look = categoryLook(cat, categories);
  return (
    <>
      <Screen>
        <Back nav={nav} label="Insights" to="/insights" />
        <div className="card" style={{ marginTop: 6, textAlign: 'center', padding: '22px 16px' }}>
          <span style={{ display: 'inline-block' }}><Coin look={look} size="lg" /></span>
          <div className="t-title" style={{ marginTop: 8 }}>{cat.name}</div>
          <div className="muted">{MONTH_NAMES[m - 1]}</div>
          <div className="t-figure neg" style={{ marginTop: 6 }}>{formatRupees(row?.total ?? 0)}</div>
          <div className="muted" style={{ marginTop: 4 }}>{total ? Math.round(((row?.total ?? 0) / total) * 100) : 0}% of what you spent</div>
        </div>
        {row && row.children.length > 0 && <div className="sect"><div className="sect-h"><span className="t-title">Inside {cat.name}</span></div><div className="group">{row.children.map((k) => <div className="row" key={k.categoryId}><span>{k.name}</span><span className="amt">{formatRupees(k.total)}</span></div>)}</div></div>}
        <div className="sect"><div className="sect-h"><span className="t-title">Entries</span></div>
          {list.length === 0 ? <div className="muted">No entries.</div> : <div className="group">{list.map((e) => <TxnRow key={e.id} e={e} accounts={accounts} categories={categories} onClick={() => nav.go(`/entry/${e.id}`)} />)}</div>}
        </div>
      </Screen>
      <BottomNav selected="/insights" />
    </>
  );
}
