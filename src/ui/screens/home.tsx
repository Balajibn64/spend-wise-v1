import { useMemo, useState, type ReactNode } from 'react';
import { accountEffect, spendingByCategory } from '../../domain/ledger';
import type { Account } from '../../domain/model';
import { formatRupees, shortDate, minusRupees } from '../format';
import { computeAlerts } from '../alerts';
import { useApp } from '../app-context';
import { BottomNav, Empty, Rupees, Screen, TapRow, TxnRow } from '../components';
import { Icon } from '../icons';
import { useCountUp } from '../motion';
import { MonthViewSheet } from '../month-view';
import { keyOf } from '../../domain/periods';
import { Coin, accountHue, categoryLook, hueFg } from '../look';
import type { Nav } from '../router';
import { DueCards } from './upcoming';

const accountSub = (a: Account, checked?: string): string =>
  a.kind === 'wallet' ? 'Rewards, not in the total' : a.kind === 'bank' ? (checked ? `Balance checked ${shortDate(checked)}` : 'Balance not checked yet') : 'Cash in hand';

/** The part of bank and cash that is the Emergency fund and sits in a real account. Lists leave it out; the account's own page shows it. */
export const fundInAccounts = (accounts: Account[], fundAccountId: string, fund: number): number =>
  fund > 0 && accounts.some((x) => x.id === fundAccountId && !x.archived && x.kind !== 'wallet') ? fund : 0;

const fundNote = (balance: number, fund: number): string =>
  balance >= fund ? `Not counting ${formatRupees(fund)} Emergency fund` : `Holds less than the ${formatRupees(fund)} Emergency fund`;

/** An account as one flat row: a small colour dot says which account, the balance is the loudest thing. */
export function AccountRow({ account, accounts, balance, checked, fund = 0, includeFund = false, onClick }: {
  account: Account; accounts: Account[]; balance: number; checked?: string; fund?: number; includeFund?: boolean; onClick: () => void;
}): ReactNode {
  const hue = accountHue(account, accounts);
  // Lists on Home leave the Emergency fund out. On Accounts the whole balance is shown, so it can be checked against the bank.
  const shown = includeFund ? balance : balance - fund;
  return (
    <button type="button" className="arow" onClick={onClick} aria-label={`${account.name}, ${formatRupees(shown)}`}>
      <span className={`coin c-${hue}`} aria-hidden="true">{account.kind === 'bank' ? Icon.bank : account.kind === 'cash' ? Icon.cash : Icon.wallet}</span>
      <span className="body"><span className="title">{account.name}</span><span className="sub">{fund > 0 ? (includeFund ? `${formatRupees(Math.min(fund, balance))} of this is your Emergency fund` : fundNote(balance, fund)) : accountSub(account, checked)}</span></span>
      <span className="num">{formatRupees(shown)}</span>
      <span className="chev" aria-hidden="true">{Icon.next}</span>
    </button>
  );
}

/** One account on its own screen: balance, and what came in and went out this month. */
export function AccountSummary({ account, balance, month, checked, fund = 0, onClick }: {
  account: Account; balance: number; month: { from: string; to: string }; checked?: string; fund?: number; onClick: () => void;
}): ReactNode {
  const { entries } = useApp();
  const { moneyIn, moneyOut } = useMemo(() => {
    let i = 0, o = 0;
    for (const e of entries) {
      if (e.deletedAt || e.date < month.from || e.date > month.to) continue;
      const eff = accountEffect(e, account.id);
      if (eff > 0) i += eff; else o -= eff;
    }
    return { moneyIn: i, moneyOut: o };
  }, [entries, account.id, month.from, month.to]);
  return (
    <button type="button" className="card summary" onClick={onClick} aria-label={`${account.name}, ${formatRupees(balance)}, check balance`}>
      <span className="cap">{account.name}</span>
      <span className="t-amount-lg">{formatRupees(balance)}</span>
      {fund > 0 && (
        <span className="flow"><span><span className="cap">Emergency fund</span><b>{formatRupees(fund)}</b></span><span><span className="cap">Free to use</span><b>{formatRupees(balance - fund)}</b></span></span>
      )}
      {account.kind !== 'wallet' && (
        <span className="flow"><span><span className="cap">In this month</span><b>{formatRupees(moneyIn)}</b></span><span><span className="cap">Out this month</span><b>{formatRupees(moneyOut)}</b></span></span>
      )}
      <span className="cap">{accountSub(account, checked)}</span>
    </button>
  );
}

/** The Emergency fund: how much is set aside against the goal. */
export function FundCard({ fund, target, label = 'Emergency fund' }: { fund: number; target: number; label?: string }): ReactNode {
  const pct = Math.min(100, target ? (fund / target) * 100 : 0);
  return (
    <div className="card summary">
      <span className="cap">{label}</span>
      <span className="t-amount-lg">{formatRupees(fund)}</span>
      <span className="bar" role="img" aria-label={`${Math.round(pct)} percent of the goal`}><i style={{ width: `${pct}%` }} /></span>
      <span className="cap">of {formatRupees(target)} goal, set aside</span>
    </div>
  );
}

export function Home({ nav }: { nav: Nav }): ReactNode {
  const app = useApp();
  const { derived: d, accounts, peopleList, settings, categories } = app;
  const alerts = computeAlerts(app);
  const bank = accounts.filter((a) => a.kind !== 'wallet' && !a.archived);
  const wallets = accounts.filter((a) => a.kind === 'wallet' && !a.archived);
  const owedTotal = peopleList.reduce((sum, p) => sum + Math.max(0, d.people[p.id] ?? 0), 0);
  const recent = [...d.liveEntries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const low = d.safe.total < 0;
  const safeShown = useCountUp(d.safe.total);
  const spentShown = useCountUp(d.month.spent);
  const incomeShown = useCountUp(d.month.income);
  const [tipHidden, setTipHidden] = useState(() => { try { return localStorage.getItem('sw-hide-payments-tip') === '1'; } catch { return false; } });
  const [picking, setPicking] = useState(false);
  const hideTip = (): void => { setTipHidden(true); try { localStorage.setItem('sw-hide-payments-tip', '1'); } catch { /* the tip just comes back next time */ } };
  const fundHeld = fundInAccounts(accounts, settings.fundAccountId, d.fund);
  const freeBank = d.safe.bankAndCash - fundHeld;
  const fundAccountName = accounts.find((x) => x.id === settings.fundAccountId && !x.archived)?.name;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const { from, to } = d.period;
  const topCats = useMemo(() => spendingByCategory(app.entries, categories, from, to).slice(0, 3), [app.entries, categories, from, to]);
  const spentTotal = d.month.spent || 1;

  return (
    <>
      <Screen hero>
        <h1 className="sr-only">Home</h1>
        <div className="topbar">
          <button type="button" className="month-pill" aria-label={`${d.period.label}, ${d.period.cycle ? 'pay cycle' : 'calendar month'}. Change how months are counted`} onClick={() => setPicking(true)}>{Icon.calendar}<span className="mp">{d.period.label}<small>{d.period.cycle ? 'Pay cycle' : 'Calendar month'}</small></span><span className="chev" aria-hidden="true">{Icon.down}</span></button>
          <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ibtn" aria-label={alerts.length ? `Alerts, ${alerts.length} new` : 'Alerts'} onClick={() => nav.go('/alerts')}>{Icon.bell}{alerts.length > 0 && <i className="dotbadge" />}</button>
            <button type="button" className="ibtn" aria-label="Settings" onClick={() => nav.go('/settings')}>{Icon.gear}</button>
          </span>
        </div>
        <div className="greet"><p className="t-screen">{greeting}</p><p>Your money right now</p></div>

        <section className="purse" aria-label="Safe to spend">
          <div className="cap">Safe to spend</div>
          <div className={`t-hero${low ? ' low' : ''}`}><Rupees text={formatRupees(safeShown)} /></div>
          <div className="wk"><span>Bank and cash</span><b><Rupees text={formatRupees(freeBank)} /></b></div>
          <div className="wk"><span>Still to pay this month</span><b><Rupees text={minusRupees(d.safe.stillDue)} /></b></div>
          {d.safe.heldForOthers > 0 && <div className="wk"><span>Held for others</span><b><Rupees text={minusRupees(d.safe.heldForOthers)} /></b></div>}
          {d.safe.setAside > 0 && fundHeld === 0 && <div className="wk"><span>Set aside</span><b><Rupees text={minusRupees(d.safe.setAside)} /></b></div>}
        </section>

        <div className="tiles">
          <button type="button" className="tile spent tap" aria-label={`Spent ${formatRupees(d.month.spent)} ${d.period.label}. See what was spent`} onClick={() => nav.go(`/spent/${keyOf(d.period)}`)}><div className="top"><span className="ico">{Icon.outward}</span>Spent<span className="chev" aria-hidden="true">{Icon.next}</span></div><div className="t-amount-lg">{formatRupees(spentShown)}</div></button>
          <button type="button" className="tile income tap" aria-label={`Income ${formatRupees(d.month.income)} ${d.period.label}. See what came in`} onClick={() => nav.go(`/income/${keyOf(d.period)}`)}><div className="top"><span className="ico">{Icon.inward}</span>Income<span className="chev" aria-hidden="true">{Icon.next}</span></div><div className="t-amount-lg">{formatRupees(incomeShown)}</div></button>
        </div>

        <DueCards />
        {app.recurring.length === 0 && !tipHidden && (
          <div className="card tip">
            <span className="coin c-indigo" aria-hidden="true">{Icon.clock}</span>
            <div className="grow"><b className="w7">Add your monthly payments</b><span className="sub">Rent, EMI, recharges, seettu. They come off Safe to spend until you pay them.</span></div>
            <div className="tip-actions">
              <button type="button" className="btn quiet small" onClick={() => nav.go('/commitment/new')}>Add</button>
              <button type="button" className="link" onClick={hideTip}>Not now</button>
            </div>
          </div>
        )}

        <div className="sect">
          <div className="sect-h"><h2 className="t-title"><button type="button" className="titlelink" onClick={() => nav.go('/accounts')}>Accounts<span className="chev" aria-hidden="true">{Icon.next}</span></button></h2><button type="button" className="link" aria-label={`${formatRupees(freeBank)} in all accounts. Manage accounts`} onClick={() => nav.go('/accounts')}>{formatRupees(freeBank)} in all</button></div>
          <div className="group">
            {bank.map((a) => <AccountRow key={a.id} account={a} accounts={accounts} balance={d.balances[a.id] ?? 0} {...(settings.balanceChecked[a.id] ? { checked: settings.balanceChecked[a.id]! } : {})} fund={a.id === settings.fundAccountId ? d.fund : 0} onClick={() => nav.go(`/account/${a.id}`)} />)}
            {wallets.length > 0 && <div className="group-label">Kept separate</div>}
            {wallets.map((a) => <AccountRow key={a.id} account={a} accounts={accounts} balance={d.balances[a.id] ?? 0} onClick={() => nav.go(`/account/${a.id}`)} />)}
          </div>
        </div>

        {topCats.length > 0 && (
          <div className="sect">
            <div className="sect-h"><h2 className="t-title">Spending overview</h2><button type="button" className="link" onClick={() => nav.go('/insights')}>Insights</button></div>
            <div className="group">
              {topCats.map((c) => {
                const look = categoryLook(categories.find((k) => k.id === c.categoryId), categories);
                const pct = Math.round((c.total / spentTotal) * 100);
                return (
                  <div className="hrow" key={c.categoryId}>
                    <Coin look={look} /><span className="name">{c.name}</span>
                    <span className="bar" style={{ color: hueFg(look.hue) }} aria-hidden="true"><i style={{ width: `${Math.max(2, pct)}%` }} /></span>
                    <span className="pct">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="sect">
          <div className="sect-h"><h2 className="t-title">Payments, people and savings</h2></div>
          <div className="group">
            <TapRow onClick={() => nav.go('/upcoming')}>
              <span style={{ flex: 1, minWidth: 0 }}>Monthly payments<span className="sub">{app.recurring.filter((r) => r.active).length === 0 ? 'None added yet' : `${app.recurring.filter((r) => r.active).length} added, ${formatRupees(d.safe.stillDue)} still to pay this month`}</span></span>
              <span className="chev" aria-hidden="true">{Icon.next}</span>
            </TapRow>
            <TapRow onClick={() => nav.go('/people')}><span>Owed to you</span><span className="amt">{formatRupees(owedTotal)}<span className="chev" aria-hidden="true">{Icon.next}</span></span></TapRow>
            <TapRow onClick={() => nav.go('/people')}><span>Held for others</span><span className="amt">{formatRupees(d.safe.heldForOthers)}<span className="chev" aria-hidden="true">{Icon.next}</span></span></TapRow>
            <TapRow onClick={() => nav.go('/fund')}>
              <span style={{ flex: 1, minWidth: 0 }}>Emergency fund<span className="sub">{formatRupees(d.fund)} of {formatRupees(settings.fundTarget)} goal{fundAccountName ? `, in ${fundAccountName}` : ''}</span><span className="bar thin" aria-hidden="true"><i style={{ width: `${Math.min(100, settings.fundTarget ? (d.fund / settings.fundTarget) * 100 : 0)}%` }} /></span></span><span className="chev" aria-hidden="true">{Icon.next}</span>
            </TapRow>
          </div>
        </div>

        <div className="sect">
          <div className="sect-h"><h2 className="t-title">Recent entries</h2><button type="button" className="link" onClick={() => nav.go('/entries')}>See all</button></div>
          {recent.length === 0
            ? <Empty title="No entries yet" hint='Tap the + button and type "tea 20" to add your first.' />
            : <div className="group">{recent.map((e) => <TxnRow key={e.id} e={e} accounts={accounts} categories={categories} onClick={() => nav.go(`/entry/${e.id}`)} />)}</div>}
        </div>
      </Screen>
      <BottomNav selected="/" />
      {picking && <MonthViewSheet onClose={() => setPicking(false)} />}
    </>
  );
}
