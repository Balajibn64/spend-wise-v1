import { useState, type ReactNode } from 'react';
import type { AccountKind } from '../../domain/model';
import { useApp } from '../app-context';
import { NoBottomNav, Select, Toggle } from '../components';
import { parseRupeesInput } from '../format';
import type { Nav } from '../router';

interface AccountRow { name: string; kind: AccountKind; balance: string }
interface PayRow { name: string; amount: string; day: string; varies: boolean; on: boolean; type: 'expense' | 'seettu_instalment'; account: string; category?: string }

/** Accounts people commonly use. Nothing is chosen for you except Cash; tap the ones you have. */
const SUGGESTED: { name: string; kind: AccountKind }[] = [
  { name: 'State Bank of India', kind: 'bank' }, { name: 'HDFC Bank', kind: 'bank' }, { name: 'ICICI Bank', kind: 'bank' }, { name: 'Axis Bank', kind: 'bank' },
  { name: 'Kotak Mahindra Bank', kind: 'bank' }, { name: 'Indian Bank', kind: 'bank' }, { name: 'Canara Bank', kind: 'bank' }, { name: 'Bank of Baroda', kind: 'bank' },
  { name: 'Punjab National Bank', kind: 'bank' }, { name: 'Union Bank', kind: 'bank' }, { name: 'Indian Overseas Bank', kind: 'bank' }, { name: 'IDFC First Bank', kind: 'bank' },
  { name: 'Cash', kind: 'cash' }, { name: 'Amazon Pay', kind: 'wallet' }, { name: 'Paytm Wallet', kind: 'wallet' },
];
const KIND_LABEL: Record<AccountKind, string> = { bank: 'Bank', cash: 'Cash', wallet: 'Wallet' };
// Things many people pay every month. All start switched off with no amount, so nothing is assumed about you.
const PAYMENTS: PayRow[] = [
  { name: 'Rent', amount: '', day: '5', varies: false, on: false, type: 'expense', account: '', category: 'Rent' },
  { name: 'Loan or EMI', amount: '', day: '10', varies: false, on: false, type: 'expense', account: '', category: 'EMI' },
  { name: 'Mobile recharge', amount: '', day: '28', varies: true, on: false, type: 'expense', account: '', category: 'Recharges' },
  { name: 'Electricity', amount: '', day: '15', varies: true, on: false, type: 'expense', account: '', category: 'Electricity' },
  { name: 'Seettu', amount: '', day: '25', varies: true, on: false, type: 'seettu_instalment', account: '' },
  { name: 'Sangam', amount: '', day: '15', varies: true, on: false, type: 'expense', account: '', category: 'Sangam' },
];

export function Onboarding({ nav }: { nav: Nav }): ReactNode {
  const { repo, run } = useApp();
  const [step, setStep] = useState(0);
  const [accounts, setAccounts] = useState<AccountRow[]>([{ name: 'Cash', kind: 'cash', balance: '' }]);
  const [other, setOther] = useState('');
  const [otherKind, setOtherKind] = useState<AccountKind>('bank');
  const [payments, setPayments] = useState<PayRow[]>(PAYMENTS);
  const [voice, setVoice] = useState(true);
  const [busy, setBusy] = useState(false);
  const badBalance = accounts.some((a) => a.balance.trim() !== '' && parseRupeesInput(a.balance, { allowZero: true }) === null);
  const badPay = payments.some((p) => p.on && !p.varies && !((parseRupeesInput(p.amount) ?? 0) > 0));
  const named = accounts.filter((a) => a.name.trim());
  const has = (name: string): boolean => accounts.some((a) => a.name.toLowerCase() === name.toLowerCase());
  const toggle = (name: string, kind: AccountKind): void => setAccounts((x) => (has(name) ? x.filter((r) => r.name.toLowerCase() !== name.toLowerCase()) : [...x, { name, kind, balance: '' }]));
  const addOther = (): void => { const n = other.trim(); if (n && !has(n)) setAccounts((x) => [...x, { name: n, kind: otherKind, balance: '' }]); setOther(''); };
  // A payment is taken from the first bank account unless the person picks another.
  const payer = named.find((a) => a.kind === 'bank')?.name ?? named[0]?.name ?? '';

  const finish = (v: boolean): void => {
    setBusy(true);
    void run(async () => {
      await repo.setup({
        accounts: named.map((a) => ({ name: a.name, kind: a.kind, openingBalance: a.balance.trim() ? (parseRupeesInput(a.balance, { allowZero: true }) ?? 0) : 0 })),
        recurring: payments.filter((p) => p.on && p.name.trim()).map((p) => ({
          name: p.name, defaultAmount: parseRupeesInput(p.amount, { allowZero: true }) ?? 0, amountVaries: p.varies,
          dueDay: Number(p.day) || 1, accountName: p.account || payer, type: p.type, ...(p.category ? { categoryName: p.category } : {}),
        })),
      });
      await repo.saveSettings({ voiceEnabled: v });
      nav.replace('/');
    }).finally(() => setBusy(false));
  };

  return (
    <div className="content">
      <NoBottomNav />
      <div className="scr fade-in">
        {step === 0 && (
          <div style={{ textAlign: 'center', paddingTop: 56 }}>
            <div className="hero-pouches" aria-hidden="true"><i className="swatch c-peacock" /><i className="swatch c-marigold" /><i className="swatch c-teal" /></div>
            <div className="t-figure" style={{ marginTop: 28 }}>Spend Wise</div>
            <div className="muted" style={{ margin: '10px auto 26px', maxWidth: '28ch', fontSize: '1rem' }}>Log what you spend in seconds and always know what is safe to spend.</div>
            <button type="button" className="btn primary block" onClick={() => setStep(1)}>Set up, 3 short steps</button>
            <div className="cap" style={{ marginTop: 12 }}>Your data stays on this phone.</div>
          </div>
        )}
        {step === 1 && (
          <>
            <div className="cap">Step 1 of 3</div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: '33%' }} /></div>
            <div className="title-lg" style={{ marginTop: 14 }}>Where is your money?</div>
            <div className="sec-text" style={{ marginTop: 4 }}>Tap the accounts you use. You can add or change them later.</div>
            <div className="chips" style={{ marginTop: 14 }} role="group" aria-label="Accounts you use">
              {SUGGESTED.map((s) => <button type="button" key={s.name} className={`chip${has(s.name) ? ' on' : ''}`} aria-pressed={has(s.name)} onClick={() => toggle(s.name, s.kind)}>{s.name}</button>)}
              {accounts.filter((a) => !SUGGESTED.some((s) => s.name.toLowerCase() === a.name.toLowerCase())).map((a) => (
                <button type="button" key={a.name} className="chip on" aria-pressed="true" onClick={() => toggle(a.name, a.kind)}>{a.name}</button>
              ))}
            </div>
            <span className="lbl" style={{ marginTop: 18 }}>Not in the list?</span>
            <div className="two" style={{ alignItems: 'center' }}>
              <input className="fx" maxLength={60} placeholder="Account name" aria-label="Other account name" value={other} onChange={(e) => setOther(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addOther(); }} />
              <button type="button" className="btn quiet" disabled={!other.trim() || has(other.trim())} onClick={addOther}>Add</button>
            </div>
            <div className="seg" role="radiogroup" aria-label="Kind of account" style={{ marginTop: 10 }}>
              {(['bank', 'cash', 'wallet'] as const).map((k) => <button type="button" key={k} role="radio" aria-checked={otherKind === k} className={otherKind === k ? 'on' : ''} onClick={() => setOtherKind(k)}>{KIND_LABEL[k]}</button>)}
            </div>
            {named.length > 0 && (
              <>
                <div className="title-lg" style={{ marginTop: 24 }}>What each one holds today</div>
                <div className="sec-text" style={{ marginTop: 4 }}>Check your bank app or count your cash. Leave one empty if you are not sure; your first balance check will correct it.</div>
                {accounts.map((a, i) => (
                  <div className="mrow" key={a.name}>
                    <span style={{ width: '48%', fontWeight: 700 }}>{a.name}<span className="sub">{KIND_LABEL[a.kind]}</span></span>
                    <input className="fx" style={{ width: '48%', minHeight: 36 }} inputMode="decimal" placeholder="₹0" aria-label={`${a.name} balance`} value={a.balance} onChange={(e) => setAccounts((x) => x.map((r, j) => (j === i ? { ...r, balance: e.target.value } : r)))} />
                  </div>
                ))}
                <div className="cap" style={{ marginTop: 8 }}>A wallet such as Amazon Pay is kept separate from your bank and cash total.</div>
              </>
            )}
            {badBalance && <div className="msg-err">One of the amounts is not a valid number.</div>}
            <button type="button" className="btn primary block" style={{ marginTop: 20 }} disabled={badBalance || named.length === 0} onClick={() => setStep(2)}>Next</button>
            {named.length === 0 && <div className="cap" style={{ marginTop: 8, textAlign: 'center' }}>Choose at least one account to continue.</div>}
          </>
        )}
        {step === 2 && (
          <>
            <div className="cap">Step 2 of 3</div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: '66%' }} /></div>
            <div className="title-lg" style={{ marginTop: 14 }}>What you pay every month</div>
            <div className="sec-text" style={{ marginTop: 4 }}>Switch on what applies to you. Nothing here is counted until you do.</div>
            <div className="rows" style={{ marginTop: 8 }}>
              {payments.map((p, i) => (
                <div className="row" key={i} style={{ flexWrap: 'wrap' }}>
                  <div style={{ flex: 1 }}>{p.name}<span className="sub">{p.varies ? 'Amount varies' : 'Fixed'}, due on day {p.day}</span></div>
                  <Toggle on={p.on} onChange={(v) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, on: v } : r)))} label={`Include ${p.name}`} />
                  {p.on && (
                    <div className="two" style={{ width: '100%', marginTop: 6 }}>
                      <input className="fx" style={{ minHeight: 36 }} inputMode="decimal" placeholder={p.varies ? "Usual amount" : "Amount"} aria-label={`${p.name} amount`} value={p.amount} onChange={(e) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))} />
                      <input className="fx" style={{ minHeight: 36 }} inputMode="numeric" aria-label={`${p.name} due day`} value={p.day} onChange={(e) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, day: e.target.value.replace(/\D/g, '').slice(0, 2) } : r)))} />
                    </div>
                  )}
                  {p.on && named.length > 1 && <div style={{ width: '100%', marginTop: 6 }}><Select label={`${p.name} paid from`} value={p.account || payer} onChange={(v) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, account: v } : r)))}>{named.map((a) => <option key={a.name} value={a.name}>Paid from {a.name}</option>)}</Select></div>}
                </div>
              ))}
            </div>
            {badPay && <div className="msg-err">Enter the amount for each fixed payment you switched on.</div>}
            <div className="cap" style={{ marginTop: 8 }}>For a seettu, enter the share you usually pay yourself. You can add more payments later.</div>
            <button type="button" className="btn primary block" style={{ marginTop: 20 }} disabled={badPay} onClick={() => setStep(3)}>Next</button>
            <button type="button" className="cap" style={{ display: 'block', margin: '12px auto 0' }} onClick={() => { setPayments((x) => x.map((r) => ({ ...r, on: false }))); setStep(3); }}>Skip for now</button>
          </>
        )}
        {step === 3 && (
          <>
            <div className="cap">Step 3 of 3</div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: '100%' }} /></div>
            <div className="title-lg" style={{ marginTop: 14 }}>Add by speaking?</div>
            <div className="sec-text" style={{ marginTop: 6 }}>Say “20 for tea, 100 for petrol” and it becomes two entries.</div>
            <div className="banner" style={{ display: 'block', marginTop: 16 }}>Chrome turns your speech into text and sends only the audio to Google. You can turn this off any time in Settings.</div>
            <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={busy} onClick={() => { setVoice(true); finish(true); }}>Turn on voice</button>
            <button type="button" className="btn secondary block" style={{ marginTop: 10 }} disabled={busy} onClick={() => { setVoice(false); finish(false); }}>Not now</button>
            <span className="sr-only">{voice ? 'Voice on' : 'Voice off'}</span>
          </>
        )}
      </div>
    </div>
  );
}
