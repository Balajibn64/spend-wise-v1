import { useState, type ReactNode } from 'react';
import { daysBetween } from '../../domain/dates';
import { personEffect } from '../../domain/ledger';
import { formatRupees, parseRupeesInput, shortDate } from '../format';
import { useApp } from '../app-context';
import { AccountOptions, Back, BottomNav, Empty, Field, Screen, Select, Sheet, TYPE_LABEL, TapRow, accountName } from '../components';
import { Avatar } from '../look';
import type { Nav } from '../router';
import { AmountInput } from '../calculator';

export function People({ nav }: { nav: Nav }): ReactNode {
  const { derived: d, peopleList } = useApp();
  const owed = peopleList.filter((p) => (d.people[p.id] ?? 0) > 0);
  const held = peopleList.filter((p) => (d.people[p.id] ?? 0) < 0);
  const rest = peopleList.filter((p) => !owed.includes(p) && !held.includes(p));
  const totalOwed = owed.reduce((s, p) => s + (d.people[p.id] ?? 0), 0);
  const totalHeld = held.reduce((s, p) => s - (d.people[p.id] ?? 0), 0);
  const lentDays = (id: string): number => {
    const first = d.liveEntries.filter((e) => e.type === 'lend' && e.personId === id).map((e) => e.date).sort()[0];
    return first ? daysBetween(first, d.today) : 0;
  };
  return (
    <>
      <Screen>
        <div className="topbar"><h1 className="t-screen">People</h1></div>
        <div className="tiles">
          <div className="tile saved"><span className="cap">Owed to you</span><div className="t-amount-lg">{formatRupees(totalOwed)}</div></div>
          <div className="tile"><span className="cap">You hold for others</span><div className="t-amount-lg">{formatRupees(totalHeld)}</div></div>
        </div>
        {peopleList.length === 0 && <Empty title="No one yet" hint="When you lend or hold money for someone, they appear here. Try “lent Ravi 500”." />}
        {owed.length > 0 && <><div className="day">Owe you</div><div className="group">{owed.map((p) => (
          <TapRow key={p.id} onClick={() => nav.go(`/person/${p.id}`)}><span className="lead"><Avatar name={p.name} index={peopleList.indexOf(p)} /><span><b className="w7">{p.name}</b><span className="sub">Owes you{lentDays(p.id) ? `, lent ${lentDays(p.id)} days ago` : ''}</span></span></span><span className="rt"><span className="amt" style={{ display: 'block' }}>{formatRupees(d.people[p.id] ?? 0)}</span><span className="link" style={{ minHeight: 0 }}>Add repayment</span></span></TapRow>
        ))}</div></>}
        {held.length > 0 && <><div className="day">You hold for</div><div className="group">{held.map((p) => (
          <TapRow key={p.id} onClick={() => nav.go(`/person/${p.id}`)}><span className="lead"><Avatar name={p.name} index={peopleList.indexOf(p)} /><span><b className="w7">{p.name}</b><span className="sub">You hold this for them</span></span></span><span className="amt">{formatRupees(-(d.people[p.id] ?? 0))}</span></TapRow>
        ))}</div></>}
        {rest.length > 0 && <><div className="day">All settled</div><div className="group">{rest.map((p) => (
          <TapRow key={p.id} onClick={() => nav.go(`/person/${p.id}`)}><span className="lead"><Avatar name={p.name} index={peopleList.indexOf(p)} /><span><b className="w7">{p.name}</b><span className="sub">All settled</span></span></span><span className="amt mut">₹0</span></TapRow>
        ))}</div></>}
      </Screen>
      <BottomNav selected="/people" />
    </>
  );
}

export function Person({ nav, id }: { nav: Nav; id: string }): ReactNode {
  const { derived: d, peopleList, accounts, repo, run, showToast, settings } = useApp();
  const person = peopleList.find((p) => p.id === id);
  const [sheet, setSheet] = useState<'repay' | 'remind' | null>(null);
  const [amount, setAmount] = useState('');
  const [into, setInto] = useState(settings.defaultAccountId || accounts[0]?.id || '');
  const [date, setDate] = useState('');
  if (!person) return <><Screen><Back nav={nav} label="People" to="/people" /><Empty title="That person is gone" hint="They may have been removed." /></Screen><BottomNav selected="/people" /></>;
  const bal = d.people[id] ?? 0;
  const history = d.liveEntries.filter((e) => e.personId === id && personEffect(e) !== 0).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const a = parseRupeesInput(amount);
  const after = a === null ? bal : Math.max(0, bal - a);

  return (
    <>
      <Screen>
        <Back nav={nav} label="People" to="/people" />
        <div className="card" style={{ marginTop: 6, textAlign: 'center', padding: '22px 16px' }}>
          <span style={{ display: 'inline-block' }}><Avatar name={person.name} index={peopleList.indexOf(person)} /></span>
          <div className="t-title" style={{ marginTop: 8 }}>{person.name}</div>
          <div className="t-figure" style={{ marginTop: 6 }}>{bal > 0 ? `Owes you ${formatRupees(bal)}` : bal < 0 ? `You hold ${formatRupees(-bal)}` : 'All settled'}</div>
          {person.remindOn && bal > 0 && <div className="muted" style={{ marginTop: 6 }}>Reminder on {shortDate(person.remindOn)}</div>}
        </div>
        {bal < 0 && <div className="muted" style={{ marginTop: 10 }}>This is money they sent for you to pay on their behalf. When you pay, add the expense and say they paid part of it.</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {bal > 0 && <button type="button" className="btn primary" style={{ flex: 1 }} onClick={() => setSheet('repay')}>Add repayment</button>}
          {bal > 0 && <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={() => { setDate(person.remindOn ?? ''); setSheet('remind'); }}>Set reminder</button>}
        </div>
        <div className="sect"><div className="sect-h"><span className="t-title">History</span></div>
          {history.length === 0 ? <div className="muted">Nothing yet.</div> : (
            <div className="group">{history.map((e) => (
              <div className="row" key={e.id}><span>{e.type === 'expense' ? 'Paid together' : e.description || TYPE_LABEL[e.type]}<span className="sub">{shortDate(e.date)}{e.accountId ? `, ${accountName(accounts, e.accountId)}` : ''}</span></span>
                <span className="amt">{formatRupees(Math.abs(personEffect(e)))}</span></div>
            ))}</div>
          )}
        </div>
      </Screen>
      <BottomNav selected="/people" />
      {sheet === 'repay' && (
        <Sheet title={`${person.name} paid you`} onClose={() => setSheet(null)}>
          <div className="muted" style={{ marginTop: 6 }}>They owe you {formatRupees(bal)}.</div>
          <Field label="Amount received" error={amount && a === null ? 'Enter an amount above ₹0.' : null}><AmountInput className="fx amount-field" value={amount} onChange={(v) => setAmount(v)} /></Field>
          <Field label="Into"><Select value={into} onChange={setInto}><AccountOptions accounts={accounts} /></Select></Field>
          <div className="banner block" style={{ marginTop: 14 }}>After this, {person.name} owes you <b className="ink">{formatRupees(after)}</b>.</div>
          <button type="button" className="btn primary block" style={{ marginTop: 14 }} disabled={a === null} onClick={() => void run(async () => {
            const made = await repo.addEntries([{ date: d.today, type: 'repayment', amount: a!, accountId: into, personId: id, description: `Repayment from ${person.name}` }]);
            setSheet(null); setAmount(''); showToast('Repayment saved', async () => { await repo.purge(made.map((m) => m.id)); });
          })}>Save</button>
        </Sheet>
      )}
      {sheet === 'remind' && (
        <Sheet title="Remind me on" onClose={() => setSheet(null)}>
          <Field label="Date"><input className="fx" type="date" value={date} min={d.today} onChange={(e) => setDate(e.target.value)} /></Field>
          <button type="button" className="btn primary block" style={{ marginTop: 14 }} onClick={() => void run(async () => { await repo.setPersonReminder(id, date || null); setSheet(null); showToast(date ? 'Reminder set' : 'Reminder removed'); })}>Save</button>
        </Sheet>
      )}
    </>
  );
}
