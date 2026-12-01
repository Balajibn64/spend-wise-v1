import { useState, type ReactNode } from 'react';
import { fromISO } from '../../domain/dates';
import { seettuNet } from '../../domain/ledger';
import type { Recurring } from '../../domain/model';
import { formatRupees, parseRupeesInput, shortDate, toInputText } from '../format';
import type { DueItem } from '../../domain/recurring';
import { paymentsMade } from '../../domain/recurring';
import { uid } from '../../data/repository';
import { useApp } from '../app-context';
import { AccountOptions, Back, BottomNav, Empty, Field, Screen, Select, Sheet, Toggle } from '../components';
import { heldForPayment } from '../held';
import { Icon } from '../icons';
import { Coin, categoryLook } from '../look';
import type { Nav } from '../router';
import { AmountInput } from '../calculator';
import { useOnce } from '../once';

const recurringLook = (r: Recurring) => categoryLook({ id: r.id, name: r.name }, []);
const dueText = (d: DueItem): string => `${shortDate(d.dueDate)}, ${d.daysUntil < 0 ? `overdue by ${-d.daysUntil} day${d.daysUntil === -1 ? '' : 's'}` : d.daysUntil === 0 ? 'today' : `in ${d.daysUntil} day${d.daysUntil === 1 ? '' : 's'}`}`;

/** "Enter amount" for a payment whose amount changes, including the seettu with family support. */
export function PaySheet({ item, onClose }: { item: DueItem; onClose: () => void }): ReactNode {
  const { repo, accounts, peopleList, entries, derived, run, showToast, confirmFundDip } = useApp();
  const r = item.recurring;
  const seettu = r.type === 'seettu_instalment';
  const [total, setTotal] = useState(r.defaultAmount > 0 ? toInputText(r.defaultAmount * (seettu ? 2 : 1)) : '');
  const [family, setFamily] = useState(seettu ? '' : '0');
  const [who, setWho] = useState(peopleList.find((p) => /father/i.test(p.name))?.name ?? '');
  const [accountId, setAccountId] = useState(r.accountId);
  const t = parseRupeesInput(total);
  const f = seettu ? parseRupeesInput(family || '0', { allowZero: true }) : 0;
  const own = t !== null && f !== null && f <= t ? t - f : null;
  const listId = 'pay-people';
  const sent = seettu ? null : heldForPayment(r.name, peopleList, entries, derived.people);
  const [useSent, setUseSent] = useState(true);
  const sentUsed = sent && t !== null ? Math.min(sent.held, t) : 0;

  const save = async (): Promise<void> => {
    if (t === null) throw new Error('amount');
    const extra = await confirmFundDip([{ type: 'expense', amount: own ?? t, accountId }]);
    if (extra === null) return;
    const made = await repo.recordRecurringPayment({
      recurringId: r.id, amount: t, date: derived.today,
      ...(sent && useSent && sentUsed > 0 ? { othersShare: { amount: sentUsed, personId: sent.person.id } } : {}),
      ...(seettu && f && f > 0 ? { familySupport: { amount: f, ...(who ? { personId: (await repo.findOrCreatePerson(who)).id } : {}) } } : {}),
    });
    if (accountId !== r.accountId) for (const e of made) await repo.updateEntry(e.id, { accountId });
    if (extra.length > 0) made.push(...(await repo.addEntries(extra)));
    onClose();
    showToast(`${r.name} saved`, async () => { await repo.purge(made.map((m) => m.id)); });
  };
  return (
    <Sheet title={`${r.name}, ${shortDate(item.dueDate)}`} onClose={onClose}>
      <Field label={seettu ? 'Total instalment this month' : 'Amount this month'} error={t === null && total ? 'Enter an amount above ₹0.' : null}>
        <AmountInput className="fx amount-field" value={total} onChange={(v) => setTotal(v)} />
      </Field>
      {sent && (
        <div className="group" style={{ marginTop: 14 }}>
          <div className="togrow"><span>Use the {formatRupees(sentUsed || sent.held)} {sent.person.name} sent<span className="sub">{sent.person.name} pays that part, so only the rest counts as your spending.</span></span><Toggle on={useSent} onChange={setUseSent} label={`Use the money ${sent.person.name} sent`} /></div>
        </div>
      )}
      {seettu && (
        <>
          <span className="lbl">Family support towards it</span>
          <div className="two">
            <input className="fx" list={listId} placeholder="Who" aria-label="Who sent it" maxLength={60} value={who} onChange={(e) => setWho(e.target.value)} />
            <AmountInput className="fx" placeholder="₹0" aria-label="Amount sent" value={family} onChange={(v) => setFamily(v)} />
          </div>
          <datalist id={listId}>{peopleList.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        </>
      )}
      <Field label="Paid from"><Select value={accountId} onChange={setAccountId}><AccountOptions accounts={accounts} /></Select></Field>
      {seettu && own !== null && t !== null && (
        <div className="banner block" style={{ marginTop: 14 }}>
          Your own share is <b className="ink">{formatRupees(own)}</b>. Paid into your seettu so far, with this: <b className="ink">{formatRupees(derived.seettu + t)}</b>.
        </div>
      )}
      {seettu && f !== null && t !== null && f > t && <div className="msg-err">Family support cannot be more than the instalment.</div>}
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={t === null || f === null || (t !== null && f !== null && f > t)} onClick={() => void run(save)}>Save</button>
    </Sheet>
  );
}

/** Pay a due item. The amount is always asked, filled in with the usual one, because what is actually paid is not always the usual amount. */
function usePay(): { pay: (i: DueItem) => void; sheet: ReactNode } {
  const [paying, setPaying] = useState<DueItem | null>(null);
  return { pay: setPaying, sheet: paying ? <PaySheet item={paying} onClose={() => setPaying(null)} /> : null };
}

/** The Upcoming (amber) and Overdue (red) cards on Home, each with a Pay action per item. */
export function DueCards(): ReactNode {
  const { derived: d } = useApp();
  const { pay, sheet } = usePay();
  // Overdue opens by itself, Upcoming stays closed so the pouches below stay in the first screen.
  const [open, setOpen] = useState({ overdue: true, upcoming: false });
  const overdue = d.due.filter((i) => !i.paid && i.daysUntil < 0);
  const upcoming = d.due.filter((i) => !i.paid && i.daysUntil >= 0);
  if (!overdue.length && !upcoming.length) return null;
  const card = (kind: 'overdue' | 'upcoming', items: DueItem[]): ReactNode => items.length === 0 ? null : (
    <div className={`duecard ${kind}`}>
      <button type="button" aria-expanded={open[kind]} onClick={() => setOpen((o) => ({ ...o, [kind]: !o[kind] }))}>
        <span className="coin" aria-hidden="true">{kind === 'overdue' ? Icon.warning : Icon.clock}</span>
        <span className="head">{items.length} {kind === 'overdue' ? 'Overdue' : 'Upcoming'}<small>{formatRupees(items.reduce((s, i) => s + i.amount, 0))} in payments</small></span>
        <span className="chev" style={{ color: 'inherit' }}>{open[kind] ? Icon.up : Icon.down}</span>
      </button>
      {open[kind] && (
        <div className="duelist">
          {items.map((i) => (
            <div className="row" key={i.recurring.id}>
              <span><b className="w7">{i.recurring.name}</b><span className="sub">{dueText(i)}</span></span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="amt">{formatRupees(i.amount)}</span><button type="button" className="btn primary small" aria-label={`Pay ${i.recurring.name}`} onClick={() => pay(i)}>Pay</button></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
  return <>{card('overdue', overdue)}{card('upcoming', upcoming)}{sheet}</>;
}

export function Upcoming({ nav }: { nav: Nav }): ReactNode {
  const { derived, recurring } = useApp();
  const { pay, sheet } = usePay();
  const open = derived.due.filter((d) => !d.paid);
  const paid = derived.due.filter((d) => d.paid);
  const total = open.reduce((s, d) => s + d.amount, 0);
  const overdue = open.filter((d) => d.daysUntil < 0);
  const week = open.filter((d) => d.daysUntil >= 0 && d.daysUntil <= 7);
  const later = open.filter((d) => d.daysUntil > 7);
  const row = (d: DueItem): ReactNode => (
    <div className="row" key={d.recurring.id}>
      <button type="button" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, textAlign: 'left' }} onClick={() => nav.go(d.recurring.type === 'seettu_instalment' ? '/seettu' : `/commitment/${d.recurring.id}`)}>
        <Coin look={recurringLook(d.recurring)} />
        <span><b className="w7">{d.recurring.name}</b><span className="sub">{dueText(d)}{d.recurring.amountVaries ? '' : `, ${formatRupees(d.amount)}`}</span></span>
      </button>
      <button type="button" className="btn quiet small" aria-label={`Pay ${d.recurring.name}`} onClick={() => pay(d)}>Pay</button>
    </div>
  );
  return (
    <>
      <Screen>
        <Back nav={nav} label="Home" to="/" />
        <h1 className="t-screen">Upcoming</h1>
        {recurring.length === 0 ? (
          <Empty title="Nothing to pay yet" hint="Add rent, an EMI, recharges or your seettu, and they will show here with their due dates." action={<button type="button" className="btn primary" onClick={() => nav.go('/commitment/new')}>Add a payment</button>} />
        ) : (
          <>
            <div className="muted" style={{ marginTop: 4 }}>{open.length ? `${formatRupees(total)} still to pay this month` : derived.due.length ? 'Everything due this month is paid.' : 'Nothing more is due this month.'}</div>
            {overdue.length > 0 && <><div className="day">Overdue</div><div className="group">{overdue.map(row)}</div></>}
            {week.length > 0 && <><div className="day">This week</div><div className="group">{week.map(row)}</div></>}
            {later.length > 0 && <><div className="day">Later this month</div><div className="group">{later.map(row)}</div></>}
            {paid.length > 0 && (
              <>
                <div className="day">Paid</div>
                <div className="group">{paid.map((d) => (
                  <div className="row" key={d.recurring.id}><span className="lead muted"><Coin look={recurringLook(d.recurring)} /><span><b className="w7">{d.recurring.name}</b><span className="sub">Paid {d.paidOn ? shortDate(d.paidOn) : ''}</span></span></span><span className="amt mut">{formatRupees(d.amount)}</span></div>
                ))}</div>
              </>
            )}
            <div className="day">All monthly payments</div>
            <div className="group">{recurring.filter((r) => r.active).sort((a, b) => a.dueDay - b.dueDay).map((r) => (
              <button type="button" className="row tap" key={r.id} onClick={() => nav.go(r.type === 'seettu_instalment' ? '/seettu' : `/commitment/${r.id}`)}>
                <span className="lead"><Coin look={recurringLook(r)} /><span><b className="w7">{r.name}</b><span className="sub">{r.amountVaries ? 'Amount changes' : formatRupees(r.defaultAmount)}, due on day {r.dueDay} of each month</span></span></span>
                <span className="chev" aria-hidden="true">{Icon.next}</span>
              </button>
            ))}</div>
            <button type="button" className="link" style={{ marginTop: 20 }} onClick={() => nav.go('/commitment/new')}>Add a payment</button>
          </>
        )}
      </Screen>
      <BottomNav selected="/" />
      {sheet}
    </>
  );
}

export function SeettuDetail({ nav }: { nav: Nav }): ReactNode {
  const { entries, recurring, repo, accounts, derived, run, showToast } = useApp();
  const seettu = recurring.find((r) => r.type === 'seettu_instalment');
  const [payout, setPayout] = useState(false);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(seettu?.accountId ?? '');
  const mine = seettu ? paymentsMade(seettu.id, entries) : [];
  const paidIn = mine.reduce((s, e) => s + e.amount, 0);
  const family = entries.filter((e) => !e.deletedAt && e.type === 'family_support' && e.description.toLowerCase().includes('seettu')).reduce((s, e) => s + e.amount, 0);
  const received = entries.filter((e) => !e.deletedAt && e.type === 'seettu_payout').reduce((s, e) => s + e.amount, 0);
  const net = seettuNet(entries);
  if (!seettu) return <><Screen><Back nav={nav} label="Upcoming" to="/upcoming" /><Empty title="No seettu yet" hint="Add your seettu as a monthly payment to track it here." action={<button type="button" className="btn primary" onClick={() => nav.go('/commitment/new')}>Add a payment</button>} /></Screen><BottomNav selected="/" /></>;
  const a = parseRupeesInput(amount);
  return (
    <>
      <Screen>
        <Back nav={nav} label="Upcoming" to="/upcoming" />
        <section className="purse" aria-label="Seettu" style={{ marginTop: 4 }}>
          <div className="label">{net >= 0 ? 'In your seettu so far' : 'Still to put in'}</div>
          <div className="t-figure">{formatRupees(Math.abs(net))}</div>
          <div className="working">
            <div><span>Instalments paid</span><b>{mine.length}</b></div>
            <div><span>Total paid in</span><b>{formatRupees(paidIn)}</b></div>
            <div><span>Family support</span><b>{formatRupees(family)}</b></div>
            <div><span>Payout received</span><b>{received ? formatRupees(received) : 'Not yet'}</b></div>
          </div>
        </section>
        <button type="button" className="btn primary block" style={{ marginTop: 14 }} onClick={() => setPayout(true)}>Record payout</button>
        <div className="sect"><div className="sect-h"><span className="t-title">Instalments</span></div>
          {mine.length === 0 ? <div className="muted">No instalments recorded yet.</div> : (
            <div className="group">{[...mine].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 12).map((e) => (
              <div className="row" key={e.id}><span className="lead"><Coin look={{ hue: 'plum', icon: Icon.pig }} /><span>{fromISO(e.date).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}<span className="sub">{shortDate(e.date)}</span></span></span><span className="amt pos">{formatRupees(e.amount)}</span></div>
            ))}</div>
          )}
        </div>
        <button type="button" className="link" style={{ marginTop: 14 }} onClick={() => nav.go(`/commitment/${seettu.id}`)}>Edit seettu details</button>
      </Screen>
      <BottomNav selected="/" />
      {payout && (
        <Sheet title="Seettu payout" onClose={() => setPayout(false)}>
          <div className="muted" style={{ marginTop: 6 }}>The payout is your own money coming back. It is not counted as income.</div>
          <Field label="Amount received" error={amount && a === null ? 'Enter an amount above ₹0.' : null}><AmountInput className="fx amount-field" value={amount} onChange={(v) => setAmount(v)} /></Field>
          <Field label="Into"><Select value={accountId} onChange={setAccountId}><AccountOptions accounts={accounts} /></Select></Field>
          <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={a === null} onClick={() => void run(async () => {
            const made = await repo.addEntries([{ date: derived.today, type: 'seettu_payout', amount: a!, accountId, description: 'Seettu payout', recurringId: undefined }]);
            setPayout(false); showToast('Payout recorded', async () => { await repo.purge(made.map((m) => m.id)); });
          })}>Save</button>
        </Sheet>
      )}
    </>
  );
}

export function CommitmentEdit({ nav, id }: { nav: Nav; id: string }): ReactNode {
  const { recurring, accounts, categories, repo, run, showToast } = useApp();
  const existing = recurring.find((r) => r.id === id);
  const isNew = id === 'new';
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? toInputText(existing.defaultAmount) : '');
  const [varies, setVaries] = useState(existing?.amountVaries ?? false);
  const [day, setDay] = useState(String(existing?.dueDay ?? 1));
  const [accountId, setAccountId] = useState(existing?.accountId ?? accounts.find((a) => !a.archived)?.id ?? '');
  const [type, setType] = useState<'expense' | 'seettu_instalment'>(existing?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? '');
  const [ends, setEnds] = useState(existing?.endAfterPayments ? String(existing.endAfterPayments) : '');
  const { busy, once } = useOnce();
  if (!isNew && !existing) return <><Screen><Back nav={nav} label="Upcoming" to="/upcoming" /><Empty title="That payment is gone" hint="It may have been deleted." /></Screen><BottomNav selected="/" /></>;
  // An amount that changes every month needs no amount here; a fixed one must be above ₹0.
  const amt = parseRupeesInput(amount, { allowZero: true }) ?? (varies && amount.trim() === '' ? 0 : null);
  const d = Number(day);
  const dayOk = Number.isInteger(d) && d >= 1 && d <= 31;
  const amountError = amount && amt === null ? 'Enter an amount.' : !varies && amt === 0 && amount ? 'Enter an amount above ₹0, or switch on “Amount changes every month”.' : null;
  const valid = name.trim() !== '' && amt !== null && (varies || amt > 0) && dayOk;
  return (
    <>
      <Screen>
        <div className="topbar"><Back nav={nav} label="Cancel" to="/upcoming" />
          {!isNew && <button type="button" className="link neg" onClick={() => void run(async () => { await repo.saveRecurring({ ...existing!, active: false }); showToast('Payment removed', async () => { await repo.saveRecurring({ ...existing!, active: true }); }); nav.go('/upcoming'); })}>Delete</button>}</div>
        <h1 className="t-screen">{isNew ? 'New payment' : name}</h1>
        <Field label="Name"><input className="fx" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={type === 'seettu_instalment' ? 'Usual share you pay yourself' : 'Amount'} error={amountError}><AmountInput className="fx" value={amount} onChange={(v) => setAmount(v)} /></Field>
        <div className="card" style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><span>Amount changes every month</span><Toggle on={varies} onChange={setVaries} label="Amount changes every month" /></div>
        <div className="two">
          <Field label="Due on day" error={day && !dayOk ? 'Choose a day from 1 to 31.' : null}><input className="fx" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))} /></Field>
          <Field label="Paid from"><Select value={accountId} onChange={setAccountId}><AccountOptions accounts={accounts} /></Select></Field>
        </div>
        <Field label="Kind"><Select value={type} onChange={(v) => setType(v as typeof type)}><option value="expense">Normal payment</option><option value="seettu_instalment">Seettu (counts as spending)</option></Select></Field>
        {type === 'expense' && <Field label="Category"><Select value={categoryId} onChange={setCategoryId}><option value="">No category</option>{categories.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        <Field label="Stops after this many payments (leave empty to continue)"><input className="fx" inputMode="numeric" value={ends} onChange={(e) => setEnds(e.target.value.replace(/\D/g, '').slice(0, 3))} /></Field>
        <button type="button" className="btn primary block" style={{ marginTop: 20 }} disabled={!valid || busy} onClick={() => once(() => run(async () => {
          await repo.saveRecurring({
            id: existing?.id ?? uid(), name, defaultAmount: amt!, amountVaries: varies, dueDay: d, accountId, type,
            ...(type === 'expense' && categoryId ? { categoryId } : {}), endAfterPayments: ends ? Number(ends) : null, active: true,
          });
          showToast('Saved'); nav.go('/upcoming');
        }))}>Save</button>
      </Screen>
      <BottomNav selected="/" />
    </>
  );
}
