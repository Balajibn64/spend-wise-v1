import { useMemo, useState, type ReactNode } from 'react';
import { fromISO } from '../../domain/dates';
import { midOf, periodOf, shiftPeriod } from '../../domain/periods';
import type { EntryType } from '../../domain/model';
import { dayLabel, formatRupees } from '../format';
import { useApp } from '../app-context';
import { AccountOptions, Back, BottomNav, Empty, Screen, Select, TYPE_LABEL, TxnRow, accountName, amountView, categoryLabel } from '../components';
import { draftFromEntry, draftToInput, EditSheet } from '../entry-form';
import { Icon } from '../icons';
import { MonthViewSheet } from '../month-view';
import { Coin, entryLook } from '../look';
import type { Nav } from '../router';

export function Entries({ nav }: { nav: Nav }): ReactNode {
  const { derived, accounts, categories, peopleList, entries, settings } = useApp();
  const [q, setQ] = useState('');
  const [account, setAccount] = useState('');
  const [type, setType] = useState('');
  const [picking, setPicking] = useState(false);
  const [anchor, setAnchor] = useState<string | null>(null); // a day inside the period being looked at; null is the current one
  const period = periodOf(settings.monthView, entries, anchor ?? derived.today, derived.today);

  const list = useMemo(() => {
    const { from, to } = period;
    const needle = q.trim().toLowerCase();
    return derived.liveEntries
      .filter((e) => e.date >= from && e.date <= to)
      .filter((e) => !account || e.accountId === account || e.toAccountId === account)
      .filter((e) => !type || e.type === type)
      .filter((e) => !needle || `${e.description} ${e.note ?? ''} ${categoryLabel(categories, e.categoryId)} ${peopleList.find((p) => p.id === e.personId)?.name ?? ''}`.toLowerCase().includes(needle))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [derived.liveEntries, period, account, type, q, categories, peopleList]);

  const next = shiftPeriod(settings.monthView, entries, period, 1, derived.today);
  const shift = (delta: -1 | 1): void => { const p = shiftPeriod(settings.monthView, entries, period, delta, derived.today); if (p) setAnchor(midOf(p)); };
  const days = [...new Set(list.map((e) => e.date))];

  return (
    <>
      <Screen>
        <div className="topbar"><h1 className="t-screen">Entries</h1>
          <span className="month-nav"><button type="button" aria-label="Previous month" onClick={() => shift(-1)}>{Icon.back}</button><button type="button" className="mp" aria-label={`${period.label}, ${period.cycle ? 'pay cycle' : 'calendar month'}. Change how months are counted`} onClick={() => setPicking(true)}>{period.label}<small>{period.cycle ? 'Pay cycle' : 'Calendar month'}</small></button><button type="button" aria-label="Next month" disabled={next === null} onClick={() => shift(1)}>{Icon.next}</button></span>
        </div>
        <label className="fx" style={{ marginTop: 10, gap: 10, cursor: 'text' }}><span className="chev">{Icon.search}</span><span className="sr-only">Search entries</span>
          <input style={{ flex: 1, background: 'none', border: 0, outline: 0, minWidth: 0 }} placeholder="Search entries" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="two" style={{ marginTop: 10 }}>
          <Select value={account} onChange={setAccount} label="Account"><option value="">All accounts</option><AccountOptions accounts={accounts} /></Select>
          <Select value={type} onChange={setType} label="Type"><option value="">All types</option>{(Object.keys(TYPE_LABEL) as EntryType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select>
        </div>
        {list.length === 0 ? (
          derived.liveEntries.length === 0
            ? <Empty title="No entries yet" hint='Type "tea 20" to add your first.' action={<button type="button" className="btn primary" onClick={() => nav.go('/add')}>Add an entry</button>} />
            : <Empty title="Nothing here" hint="No entries match this month and these filters." />
        ) : days.map((d) => (
          <div key={d}>
            <div className="day">{dayLabel(d, derived.today)}</div>
            <div className="group">{list.filter((e) => e.date === d).map((e) => <TxnRow key={e.id} e={e} accounts={accounts} categories={categories} onClick={() => nav.go(`/entry/${e.id}`)} />)}</div>
          </div>
        ))}
      </Screen>
      <BottomNav selected="/entries" />
      {picking && <MonthViewSheet onClose={() => setPicking(false)} />}
    </>
  );
}

export function EntryDetail({ nav, id }: { nav: Nav; id: string }): ReactNode {
  const { entries, accounts, categories, peopleList, repo, run, showToast } = useApp();
  const [editing, setEditing] = useState(false);
  const e = entries.find((x) => x.id === id && !x.deletedAt);
  if (!e) return <><Screen><Back nav={nav} label="Entries" to="/entries" /><Empty title="This entry is gone" hint="It may have been deleted." /></Screen><BottomNav selected="/entries" /></>;
  const v = amountView(e);
  const person = peopleList.find((p) => p.id === e.personId)?.name;
  const del = async (): Promise<void> => {
    await repo.softDelete([e.id]);
    nav.back('/entries');
    showToast('Entry deleted', async () => { await repo.restore([e.id]); });
  };
  return (
    <>
      <Screen>
        <Back nav={nav} label="Entries" to="/entries" />
        <div className="card" style={{ marginTop: 6, textAlign: 'center', padding: '24px 16px' }}>
          <span style={{ display: 'inline-block' }}><Coin look={entryLook(e, categories)} size="lg" /></span>
          <div className="t-title" style={{ marginTop: 10 }}>{e.description || TYPE_LABEL[e.type]}</div>
          <div className="t-figure" style={{ marginTop: 6, color: v.cls === 'neg' ? 'var(--negative)' : v.cls === 'pos' ? 'var(--positive)' : undefined }}>{v.text}</div>
        </div>
        <div className="group" style={{ marginTop: 12 }}>
          <div className="row"><span className="muted">Type</span><span>{TYPE_LABEL[e.type]}</span></div>
          {e.categoryId && <div className="row"><span className="muted">Category</span><span>{categoryLabel(categories, e.categoryId)}</span></div>}
          <div className="row"><span className="muted">{e.type === 'transfer' ? 'From' : 'Account'}</span><span>{accountName(accounts, e.accountId) || 'Not tied to an account'}</span></div>
          {e.toAccountId && <div className="row"><span className="muted">To</span><span>{accountName(accounts, e.toAccountId)}</span></div>}
          {person && <div className="row"><span className="muted">Person</span><span>{person}</span></div>}
          {e.othersShare ? <div className="row"><span className="muted">Paid by someone else</span><span>{formatRupees(e.othersShare)}</span></div> : null}
          {e.isSalary && <div className="row"><span className="muted">Salary</span><span>Starts a pay cycle</span></div>}
          <div className="row"><span className="muted">Date</span><span>{fromISO(e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
          <div className="row"><span className="muted">Added by</span><span>{{ typed: 'Typed', voice: 'Voice', import: 'Import', recurring: 'Recurring payment' }[e.source ?? 'typed']}</span></div>
        </div>
        {e.note && <div className="card notecard" style={{ marginTop: 12 }}><span className="lbl">Note</span><p>{e.note}</p></div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          {['seettu_instalment', 'seettu_payout', 'set_aside', 'fund_release'].includes(e.type) ? null : <button type="button" className="btn primary" style={{ flex: 1 }} onClick={() => setEditing(true)}>Edit</button>}
          <button type="button" className="btn danger" style={{ flex: 1 }} onClick={() => void run(del)}>Delete</button>
        </div>
      </Screen>
      <BottomNav selected="/entries" />
      {editing && (
        <EditSheet title="Edit entry" initial={draftFromEntry(e, peopleList)} onClose={() => setEditing(false)}
          onSave={async (d) => { const input = await draftToInput(d, async (n) => (await repo.findOrCreatePerson(n)).id); await repo.updateEntry(e.id, { ...input, categoryId: input.categoryId, personId: input.personId, othersShare: input.othersShare, toAccountId: input.toAccountId }); setEditing(false); showToast('Entry updated'); }} />
      )}
    </>
  );
}
