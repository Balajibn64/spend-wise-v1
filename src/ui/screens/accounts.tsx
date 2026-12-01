import { useState, type ReactNode } from 'react';
import { useApp } from '../app-context';
import { AccountOptions, Back, BottomNav, CategoryOptions, Empty, Field, Screen, Select, Sheet, TapRow, TxnRow } from '../components';
import { dayLabel, formatRupees, MONTH_NAMES, parseRupeesInput, shortDate, minusRupees, toInputText } from '../format';
import { Coin } from '../look';
import { Icon } from '../icons';
import { AccountRow, AccountSummary, FundCard } from './home';
import type { Account, AccountKind } from '../../domain/model';
import type { Nav } from '../router';
import { AmountInput } from '../calculator';

export function Accounts({ nav, open }: { nav: Nav; open?: 'transfer' }): ReactNode {
  const { accounts, derived: d, settings, repo, run, showToast } = useApp();
  const [sheet, setSheet] = useState<'transfer' | 'account' | null>(open ?? null);
  const bank = accounts.filter((a) => a.kind !== 'wallet' && !a.archived);
  const wallets = accounts.filter((a) => a.kind === 'wallet' && !a.archived);
  // Every bank account added together, the Emergency fund included. Cash and wallets are not part of it.
  const bankTotal = bank.filter((a) => a.kind === 'bank').reduce((n, a) => n + (d.balances[a.id] ?? 0), 0);
  const cashAccounts = bank.filter((a) => a.kind === 'cash');
  const cashTotal = cashAccounts.length ? cashAccounts.reduce((n, a) => n + (d.balances[a.id] ?? 0), 0) : null;
  const fundBank = bank.find((a) => a.id === settings.fundAccountId && a.kind === 'bank');
  const fundCash = bank.find((a) => a.id === settings.fundAccountId && a.kind === 'cash');
  const fundInBank = fundBank ? Math.max(0, d.fund) : 0;
  const fundInCash = fundCash ? Math.max(0, d.fund) : 0;
  const row = (a: (typeof accounts)[number]): ReactNode => (
    <AccountRow key={a.id} account={a} accounts={accounts} balance={d.balances[a.id] ?? 0} {...(settings.balanceChecked[a.id] ? { checked: settings.balanceChecked[a.id]! } : {})} fund={a.id === settings.fundAccountId ? d.fund : 0} includeFund onClick={() => nav.go(`/account/${a.id}`)} />
  );
  return (
    <>
      <Screen>
        <Back nav={nav} label="Home" to="/" />
        <h1 className="t-screen">Accounts</h1>
        <section className="card totalcard" aria-label="Balance of your accounts">
          <dl className="stmt">
            <div className="line big"><dt>In bank accounts</dt><dd>{formatRupees(bankTotal)}</dd></div>
            {fundInBank > 0 && <div className="line"><dt>Emergency fund<small>kept in {fundBank?.name}</small></dt><dd className="neg">{minusRupees(fundInBank)}</dd></div>}
            {fundInBank > 0 && <div className="line total"><dt>Free in bank accounts</dt><dd>{formatRupees(bankTotal - fundInBank)}</dd></div>}
            {cashTotal !== null && <div className="line"><dt>Cash in hand</dt><dd>{formatRupees(cashTotal)}</dd></div>}
            {fundInCash > 0 && <div className="line"><dt>Emergency fund<small>kept in {fundCash?.name}</small></dt><dd className="neg">{minusRupees(fundInCash)}</dd></div>}
            {cashTotal !== null && <div className="line total"><dt>Free to spend from</dt><dd>{formatRupees(bankTotal - fundInBank + cashTotal - fundInCash)}</dd></div>}
          </dl>
          <div className="cap">The first line matches your bank apps. {wallets.length > 0 ? 'Wallets such as Amazon Pay are kept separate.' : ''}</div>
        </section>
        <div className="group" style={{ marginTop: 14 }}>{bank.map(row)}</div>
        {wallets.length > 0 && <><div className="cap" style={{ margin: '18px 4px 8px' }}>Kept separate</div><div className="group">{wallets.map(row)}</div></>}
        {accounts.some((a) => a.archived) && (
          <>
            <div className="cap" style={{ margin: '18px 4px 8px' }}>Hidden accounts</div>
            <div className="group">{accounts.filter((a) => a.archived).map((a) => (
              <div className="row" key={a.id}><span>{a.name}<span className="sub">Not counted in your totals</span></span><button type="button" className="btn quiet small" aria-label={`Show ${a.name} again`} onClick={() => void run(async () => { await repo.setAccountArchived(a.id, false); showToast(`${a.name} is back`); })}>Show</button></div>
            ))}</div>
          </>
        )}
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button type="button" className="btn primary" style={{ flex: 1 }} onClick={() => setSheet('transfer')}>{Icon.transfer}Transfer</button>
          <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={() => nav.go('/balance')}>Check balance</button>
        </div>
        <button type="button" className="link" style={{ marginTop: 14 }} onClick={() => setSheet('account')}>Add account</button>
      </Screen>
      <BottomNav selected="/" />
      {sheet === 'transfer' && <TransferSheet onClose={() => setSheet(null)} onSave={(made) => { setSheet(null); showToast('Transfer saved', async () => { await repo.purge(made); }); }} run={run} />}
      {sheet === 'account' && <AddAccountSheet onClose={() => setSheet(null)} />}
    </>
  );
}

function TransferSheet({ onClose, onSave, run }: { onClose: () => void; onSave: (ids: string[]) => void; run: ReturnType<typeof useApp>['run'] }): ReactNode {
  const { accounts, repo, derived, confirmFundDip } = useApp();
  const active = accounts.filter((a) => !a.archived);
  const [from, setFrom] = useState(active[0]?.id ?? '');
  const [to, setTo] = useState(active[1]?.id ?? '');
  const [amount, setAmount] = useState('');
  const a = parseRupeesInput(amount);
  return (
    <Sheet title="Transfer" onClose={onClose}>
      <Field label="From"><Select value={from} onChange={setFrom}><AccountOptions accounts={accounts} /></Select></Field>
      <Field label="To"><Select value={to} onChange={setTo}><AccountOptions accounts={accounts} /></Select></Field>
      <Field label="Amount" error={amount && a === null ? 'Enter an amount above ₹0.' : null}><AmountInput className="fx amount-field" value={amount} onChange={(v) => setAmount(v)} /></Field>
      <div className="banner block" style={{ marginTop: 14 }}>Not counted as spending.</div>
      <button type="button" className="btn primary block" style={{ marginTop: 14 }} disabled={a === null || from === to} onClick={() => void run(async () => {
        const extra = await confirmFundDip([{ type: 'transfer', amount: a!, accountId: from, toAccountId: to }]);
        if (extra === null) return;
        const made = await repo.addEntries([{ date: derived.today, type: 'transfer', amount: a!, accountId: from, toAccountId: to, description: 'Transfer' }, ...extra]);
        onSave(made.map((m) => m.id));
      })}>Save transfer</button>
      {from === to && <div className="msg-err">Choose two different accounts.</div>}
    </Sheet>
  );
}

function AddAccountSheet({ onClose }: { onClose: () => void }): ReactNode {
  const { repo, run, showToast } = useApp();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('bank');
  const [balance, setBalance] = useState('0');
  const b = parseRupeesInput(balance, { allowZero: true });
  return (
    <Sheet title="Add account" onClose={onClose}>
      <Field label="Name"><input className="fx" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <span className="lbl">Type</span>
      <div className="seg" role="radiogroup">{(['bank', 'cash', 'wallet'] as const).map((k) => <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'bank' ? 'Bank' : k === 'cash' ? 'Cash' : 'Wallet'}</button>)}</div>
      <Field label="Money in it today" error={b === null ? 'Enter an amount.' : null}><input className="fx" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} /></Field>
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={!name.trim() || b === null} onClick={() => void run(async () => { await repo.addAccount(name, kind, b!); onClose(); showToast('Account added'); })}>Save</button>
    </Sheet>
  );
}

export function AccountDetail({ nav, id }: { nav: Nav; id: string }): ReactNode {
  const { accounts, categories, derived: d, settings } = useApp();
  const [editing, setEditing] = useState(false);
  const a = accounts.find((x) => x.id === id);
  if (!a) return <><Screen><Back nav={nav} label="Accounts" to="/accounts" /><Empty title="Account not found" hint="It may have been removed." /></Screen><BottomNav selected="/" /></>;
  const month = d.period;
  const list = d.liveEntries.filter((e) => e.accountId === id || e.toAccountId === id).sort((x, y) => y.date.localeCompare(x.date) || y.createdAt.localeCompare(x.createdAt)).slice(0, 100);
  const days = [...new Set(list.map((e) => e.date))];
  return (
    <>
      <Screen>
        <Back nav={nav} label="Accounts" to="/accounts" />
        <div style={{ marginTop: 6 }}>
          <AccountSummary account={a} balance={d.balances[id] ?? 0} month={month} fund={id === settings.fundAccountId ? d.fund : 0} {...(settings.balanceChecked[id] ? { checked: settings.balanceChecked[id]! } : {})} onClick={() => nav.go(`/balance/${id}`)} />
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}><button type="button" className="btn secondary small" onClick={() => nav.go(`/balance/${id}`)}>Check balance</button><button type="button" className="btn secondary small" onClick={() => setEditing(true)}>Edit account</button></div>
        {list.length === 0 ? <Empty title="No entries" hint="Nothing has been recorded in this account yet." /> : days.map((day) => (
          <div key={day}><div className="day">{dayLabel(day, d.today)}</div><div className="group">{list.filter((e) => e.date === day).map((e) => (
            <TxnRow key={e.id} e={e} accounts={accounts} categories={categories} onClick={() => nav.go(`/entry/${e.id}`)} />
          ))}</div></div>
        ))}
      </Screen>
      <BottomNav selected="/" />
      {editing && <EditAccountSheet account={a} balance={d.balances[id] ?? 0} onClose={() => setEditing(false)} onHidden={() => nav.replace('/accounts')} />}
    </>
  );
}

/** Rename an account, change its kind or its balance today, or hide it. */
function EditAccountSheet({ account, balance, onClose, onHidden }: { account: Account; balance: number; onClose: () => void; onHidden: () => void }): ReactNode {
  const { repo, run, showToast } = useApp();
  const [name, setName] = useState(account.name);
  const [kind, setKind] = useState<AccountKind>(account.kind);
  const [text, setText] = useState(toInputText(balance));
  const [hiding, setHiding] = useState(false);
  const b = parseRupeesInput(text, { allowZero: true });
  return (
    <>
      <Sheet title="Edit account" onClose={onClose}>
        <Field label="Name"><input className="fx" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <span className="lbl">Type</span>
        <div className="seg" role="radiogroup" aria-label="Type of account">{(['bank', 'cash', 'wallet'] as const).map((k) => <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'bank' ? 'Bank' : k === 'cash' ? 'Cash' : 'Wallet'}</button>)}</div>
        <Field label="Balance today" error={b === null ? 'Enter an amount.' : null}><AmountInput className="fx" value={text} onChange={setText} /></Field>
        <div className="cap" style={{ marginTop: 6 }}>Changing the balance moves the account's starting balance, so no entry is added.</div>
        <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={!name.trim() || b === null} onClick={() => void run(async () => {
          await repo.updateAccount(account.id, { name, kind });
          if (b !== null && b !== balance) await repo.adjustOpeningBalance(account.id, b - balance);
          onClose(); showToast('Account saved');
        })}>Save</button>
        <button type="button" className="btn danger block" style={{ marginTop: 10 }} onClick={() => setHiding(true)}>Hide this account</button>
      </Sheet>
      {hiding && (
        <Sheet title="Hide this account?" onClose={() => setHiding(false)} over>
          <div className="sec-text" style={{ marginTop: 6 }}>{account.name} and its {formatRupees(balance)} will no longer count in your totals or appear in lists. Its entries stay, and you can show it again from Accounts.</div>
          <button type="button" className="btn danger block" style={{ marginTop: 16 }} onClick={() => void run(async () => { await repo.setAccountArchived(account.id, true); showToast(`${account.name} hidden`); onHidden(); })}>Hide it</button>
          <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => setHiding(false)}>Cancel</button>
        </Sheet>
      )}
    </>
  );
}

export function BalanceCheck({ nav, id }: { nav: Nav; id?: string }): ReactNode {
  const { accounts, derived: d, repo, run, showToast, settings } = useApp();
  const checkable = accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(id ?? checkable.find((a) => a.kind === 'bank')?.id ?? checkable[0]?.id ?? '');
  const app = d.balances[accountId] ?? 0;
  const [text, setText] = useState('');
  const shown = parseRupeesInput(text, { allowZero: true });
  const diff = shown === null ? null : shown - app;
  const first = !settings.balanceChecked[accountId];
  const done = async (): Promise<void> => { await repo.markBalanceChecked(accountId, d.today); nav.go('/accounts'); };
  return (
    <Screen>
      <div className="topbar"><Back nav={nav} to="/accounts" /></div>
      <h1 className="t-screen">Check a balance</h1>
      <Field label="Account"><Select value={accountId} onChange={(v) => { setAccountId(v); setText(''); }}><AccountOptions accounts={accounts} /></Select></Field>
      <span className="lbl">The app says</span><div className="t-amount-lg">{formatRupees(app)}</div>
      <Field label={accounts.find((a) => a.id === accountId)?.kind === 'cash' ? 'The cash you have' : 'Your bank shows'} error={text && shown === null ? 'Enter an amount.' : null}>
        <input className="fx" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)}  />
      </Field>
      {diff !== null && (diff === 0
        ? <><div className="banner block" style={{ marginTop: 16 }}>The balances match.</div><button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={() => void run(done)}>Done</button></>
        : <>
            <div className="banner block" style={{ marginTop: 16 }}><b className="ink">{formatRupees(Math.abs(diff))} {diff < 0 ? 'less' : 'more'}</b> in the {accounts.find((a) => a.id === accountId)?.kind === 'cash' ? 'cash' : 'bank'} than in the app.</div>
            {first && <div className="cap" style={{ marginTop: 10 }}>This is the first check for this account. If you did not enter a starting balance, or it was a guess, this is the gap. Setting the starting balance fixes it without adding an entry.</div>}
            {first && <button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={() => void run(async () => {
              await repo.adjustOpeningBalance(accountId, diff);
              await repo.markBalanceChecked(accountId, d.today);
              nav.go('/accounts'); showToast('Starting balance set. The balances match now', async () => { await repo.adjustOpeningBalance(accountId, -diff); });
            })}>Set my starting balance to {formatRupees(shown ?? 0)}</button>}
            <button type="button" className={`btn block ${first ? 'secondary' : 'primary'}`} style={{ marginTop: first ? 10 : 16 }} onClick={() => void run(async () => {
              const other = (await repo.db.categories.toArray()).find((c) => c.name === 'Other' && !c.parentId);
              const made = await repo.addEntries([{ date: d.today, type: diff < 0 ? 'expense' : 'income', amount: Math.abs(diff), accountId, description: diff < 0 ? 'Unlogged spending' : 'Unlogged income', ...(diff < 0 && other ? { categoryId: other.id } : {}) }]);
              await repo.markBalanceChecked(accountId, d.today);
              nav.go('/accounts'); showToast('Balance matches now', async () => { await repo.purge(made.map((m) => m.id)); });
            })}>Record {formatRupees(Math.abs(diff))} as unlogged {diff < 0 ? 'spending' : 'income'}</button>
            <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => nav.go('/entries')}>I’ll find the missing entry</button>
          </>)}
    </Screen>
  );
}

export function Fund({ nav }: { nav: Nav }): ReactNode {
  const { derived: d, settings, accounts, categories, entries, repo, run, showToast } = useApp();
  const [sheet, setSheet] = useState<'add' | 'take' | 'where' | 'goal' | null>(null);
  const [amount, setAmount] = useState('');
  const [spent, setSpent] = useState(true); // taking money out: spent it, or just moving it back to spendable
  const [what, setWhat] = useState('');
  const [accountPick, setAccountPick] = useState('');
  const [moveFrom, setMoveFrom] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [goalText, setGoalText] = useState('');
  const [monthlyText, setMonthlyText] = useState('');
  const a = parseRupeesInput(amount);
  const target = settings.fundTarget;
  const monthly = settings.monthlySavingTarget;
  const keepers = accounts.filter((x) => x.kind !== 'wallet' && !x.archived);
  const fundAccount = keepers.find((x) => x.id === settings.fundAccountId);
  const fundBalance = fundAccount ? (d.balances[fundAccount.id] ?? 0) : 0;
  const accountId = accountPick || fundAccount?.id || settings.defaultAccountId || accounts[0]?.id || '';
  const left = Math.max(0, target - d.fund);
  let forecast = '';
  if (left === 0) forecast = 'You have reached your goal.';
  else if (monthly > 0) {
    const n = Math.ceil(left / monthly); const f = new Date(Number(d.today.slice(0, 4)), Number(d.today.slice(5, 7)) - 1 + n, 1);
    forecast = `At ${formatRupees(monthly)} a month, you reach it in ${MONTH_NAMES[f.getMonth()]}.`;
  }
  const history = entries.filter((e) => !e.deletedAt && (e.type === 'set_aside' || e.type === 'fund_release')).sort((x, y) => y.date.localeCompare(x.date) || y.createdAt.localeCompare(x.createdAt));
  const open = (mode: 'add' | 'take'): void => { setAmount(''); setWhat(''); setCategoryId(''); setMoveFrom(''); setAccountPick(''); setSheet(mode); };
  const openGoal = (): void => { setGoalText(String(target / 100)); setMonthlyText(String(monthly / 100)); setSheet('goal'); };
  const tooMuch = sheet === 'take' && a !== null && a > d.fund;
  const goal = parseRupeesInput(goalText);
  const monthlyAmount = parseRupeesInput(monthlyText);
  const shortfall = fundAccount && fundBalance < d.fund ? d.fund - fundBalance : 0;

  const chooseAccount = (id: string): Promise<void> => run(async () => {
    await repo.saveSettings({ fundAccountId: id });
    setSheet(null);
  }).then(() => undefined);

  const saveGoal = (): Promise<void> => run(async () => {
    await repo.saveSettings({ fundTarget: goal!, monthlySavingTarget: monthlyAmount! });
    setSheet(null); showToast('Goal saved');
  }).then(() => undefined);

  const addMoney = (): Promise<void> => run(async () => {
    // Money coming from another account is moved into the fund's account in the same step.
    const move = fundAccount && moveFrom && moveFrom !== fundAccount.id
      ? [{ date: d.today, type: 'transfer' as const, amount: a!, accountId: moveFrom, toAccountId: fundAccount.id, description: 'To Emergency fund' }]
      : [];
    const made = await repo.addEntries([{ date: d.today, type: 'set_aside' as const, amount: a!, description: 'Added to Emergency fund' }, ...move]);
    setSheet(null); showToast(move.length ? `Moved to ${fundAccount!.name} and added to the fund` : 'Added to the fund', async () => { await repo.purge(made.map((m) => m.id)); });
  }).then(() => undefined);

  const takeOut = (): Promise<void> => run(async () => {
    const release = { date: d.today, type: 'fund_release' as const, amount: a!, description: spent ? 'Used from Emergency fund' : 'Moved back to spendable' };
    // Spent: the money really left an account, so record the expense too, in one step with the release.
    const made = await repo.addEntries(spent
      ? [release, { date: d.today, type: 'expense' as const, amount: a!, accountId, description: what.trim() || 'Emergency spending', ...(categoryId ? { categoryId } : {}) }]
      : [release]);
    setSheet(null); showToast(spent ? 'Recorded as spent from the fund' : 'Moved back to spendable', async () => { await repo.purge(made.map((m) => m.id)); });
  }).then(() => undefined);

  return (
    <>
      <Screen>
        <Back nav={nav} label="Home" to="/" />
        <h1 className="t-screen">Emergency fund</h1>
        <div style={{ marginTop: 14 }}><FundCard fund={d.fund} target={target} label="Saved so far" /></div>
        <div className="muted" style={{ marginTop: 10 }}>{forecast}</div>
        <div className="group" style={{ marginTop: 12 }}>
          <TapRow onClick={() => setSheet('where')}>
            <span style={{ flex: 1, minWidth: 0 }}>Kept in<span className="sub">{fundAccount ? `${fundAccount.name} holds ${formatRupees(fundBalance)}` : 'Choose the account this money lives in'}</span></span>
            <span className="amt">{fundAccount ? fundAccount.name : 'Choose'}<span className="chev" aria-hidden="true">{Icon.next}</span></span>
          </TapRow>
          <TapRow onClick={openGoal}>
            <span style={{ flex: 1, minWidth: 0 }}>Goal<span className="sub">{formatRupees(monthly)} a month</span></span>
            <span className="amt">{formatRupees(target)}<span className="chev" aria-hidden="true">{Icon.next}</span></span>
          </TapRow>
          <div className="row"><span>Saved this month</span><span className="amt pos">{formatRupees(d.month.saved)}</span></div>
        </div>
        {shortfall > 0 && fundAccount && <div className="errbox" role="status"><b>{fundAccount.name} holds {formatRupees(fundBalance)}</b>, which is {formatRupees(shortfall)} less than the fund. Add money to it, or choose another account.</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button type="button" className="btn primary" style={{ flex: 1 }} onClick={() => open('add')}>Add money</button>
          <button type="button" className="btn secondary" style={{ flex: 1 }} disabled={d.fund <= 0} onClick={() => open('take')}>Take money out</button>
        </div>
        <div className="cap" style={{ marginTop: 10 }}>Added money is set aside, so safe to spend leaves it out. If you use some of it, take it out here so the fund stays true.</div>
        <div className="sect"><div className="sect-h"><span className="t-title">History</span></div>
          {history.length === 0 ? <div className="muted">Nothing yet.</div> : <div className="group">{history.map((e) => <div className="row" key={e.id}><span className="lead"><Coin look={{ hue: 'teal', icon: Icon.pig }} size="sm" /><span>{e.description}<span className="sub">{shortDate(e.date)}</span></span></span><span className={`amt ${e.type === 'set_aside' ? 'pos' : 'mut'}`}>{e.type === 'set_aside' ? formatRupees(e.amount, { sign: true }) : minusRupees(e.amount)}</span></div>)}</div>}
        </div>
      </Screen>
      <BottomNav selected="/" />
      {sheet === 'add' && (
        <Sheet title="Add to the fund" onClose={() => setSheet(null)}>
          <div className="sec-text" style={{ marginTop: 4 }}>{fundAccount ? `The money stays in ${fundAccount.name}.` : 'The money stays in your bank account.'} It is only set aside, so it is not counted as safe to spend.</div>
          <Field label="Amount" error={amount && a === null ? 'Enter an amount above ₹0.' : null}><AmountInput className="fx" value={amount} onChange={(v) => setAmount(v)} /></Field>
          {fundAccount && (
            <Field label="Where is the money now?">
              <Select value={moveFrom} onChange={setMoveFrom}>
                <option value="">Already in {fundAccount.name}</option>
                {keepers.filter((x) => x.id !== fundAccount.id).map((x) => <option key={x.id} value={x.id}>In {x.name}, move it to {fundAccount.name}</option>)}
              </Select>
            </Field>
          )}
          <button type="button" className="btn primary block" style={{ marginTop: 14 }} disabled={a === null} onClick={() => void addMoney()}>Save</button>
        </Sheet>
      )}
      {sheet === 'where' && (
        <Sheet title="Where is the fund kept?" onClose={() => setSheet(null)}>
          <div className="sec-text" style={{ marginTop: 4 }}>Pick the account your Emergency fund lives in, for example your savings account.</div>
          <div className="group" style={{ marginTop: 12 }}>
            {keepers.map((x) => (
              <button type="button" key={x.id} className="arow" role="radio" aria-checked={x.id === fundAccount?.id} onClick={() => void chooseAccount(x.id)}>
                <span className="body"><span className="title">{x.name}</span><span className="sub">{formatRupees(d.balances[x.id] ?? 0)} now</span></span>
                {x.id === fundAccount?.id && <span className="chev" aria-hidden="true">{Icon.check}</span>}
              </button>
            ))}
          </div>
          {fundAccount && <button type="button" className="btn secondary block" style={{ marginTop: 12 }} onClick={() => void chooseAccount('')}>Not in one account</button>}
        </Sheet>
      )}
      {sheet === 'goal' && (
        <Sheet title="Fund goal" onClose={() => setSheet(null)}>
          <Field label="Goal amount" error={goalText && goal === null ? 'Enter an amount above ₹0.' : null}><AmountInput className="fx" value={goalText} onChange={(v) => setGoalText(v)} /></Field>
          <Field label="Saving target for each month" error={monthlyText && monthlyAmount === null ? 'Enter an amount above ₹0.' : null}><AmountInput className="fx" value={monthlyText} onChange={(v) => setMonthlyText(v)} /></Field>
          <div className="cap" style={{ marginTop: 8 }}>The monthly target is used to estimate when you reach the goal.</div>
          <button type="button" className="btn primary block" style={{ marginTop: 14 }} disabled={goal === null || monthlyAmount === null} onClick={() => void saveGoal()}>Save</button>
        </Sheet>
      )}
      {sheet === 'take' && (
        <Sheet title="Take money out" onClose={() => setSheet(null)}>
          <div className="sec-text" style={{ marginTop: 4 }}>You have {formatRupees(d.fund)} in the fund. What happened to the money?</div>
          <div className="seg" role="radiogroup" aria-label="What happened to the money" style={{ marginTop: 10 }}>
            <button type="button" role="radio" aria-checked={spent} className={spent ? 'on' : ''} onClick={() => setSpent(true)}>I spent it</button>
            <button type="button" role="radio" aria-checked={!spent} className={!spent ? 'on' : ''} onClick={() => setSpent(false)}>Move back to spendable</button>
          </div>
          <Field label="Amount" error={amount && a === null ? 'Enter an amount above ₹0.' : tooMuch ? 'That is more than the fund holds.' : null}><AmountInput className="fx" value={amount} onChange={(v) => setAmount(v)} /></Field>
          {spent ? (
            <>
              <Field label="What for"><input className="fx" maxLength={200} placeholder="For example, hospital" value={what} onChange={(e) => setWhat(e.target.value)} /></Field>
              <div className="two">
                <Field label="Paid from"><Select value={accountId} onChange={setAccountPick}><AccountOptions accounts={accounts} /></Select></Field>
                <Field label="Category"><Select value={categoryId} onChange={setCategoryId}><option value="">No category</option><CategoryOptions categories={categories} /></Select></Field>
              </div>
              <div className="cap" style={{ marginTop: 8 }}>This records the spending and lowers the fund. Your account balance falls by the same amount.</div>
            </>
          ) : <div className="cap" style={{ marginTop: 8 }}>The money stays in your account and becomes part of safe to spend again. No spending is recorded.</div>}
          <button type="button" className="btn primary block" style={{ marginTop: 14 }} disabled={a === null || tooMuch || (spent && !accountId)} onClick={() => void takeOut()}>Save</button>
        </Sheet>
      )}
    </>
  );
}
