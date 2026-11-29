import { useState, type ReactNode } from 'react';
import type { AccountKind } from '../../domain/model';
import { useApp } from '../app-context';
import { NoBottomNav, Select, Toggle } from '../components';
import { parseRupeesInput } from '../format';
import { Icon } from '../icons';
import { ALL_CHOICES, POPULAR, type Choice } from '../bank-list';
import type { Nav } from '../router';

interface AccountRow { name: string; kind: AccountKind; balance: string }
interface PayRow { name: string; amount: string; day: string; varies: boolean; on: boolean; type: 'expense' | 'seettu_instalment'; account: string; category?: string }

const UPI_APP = /\b(?:google\s?pay|gpay|g pay|phone\s?pe|phonepe|bhim|upi)\b/i;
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
  const [find, setFind] = useState('');
  const [otherKind, setOtherKind] = useState<AccountKind>('bank');
  const [payments, setPayments] = useState<PayRow[]>(PAYMENTS);
  const [voice, setVoice] = useState(true);
  const [busy, setBusy] = useState(false);
  const badBalance = accounts.some((a) => a.balance.trim() !== '' && parseRupeesInput(a.balance, { allowZero: true }) === null);
  const badPay = payments.some((p) => p.on && !p.varies && !((parseRupeesInput(p.amount) ?? 0) > 0));
  const named = accounts.filter((a) => a.name.trim());
  const has = (name: string): boolean => accounts.some((a) => a.name.toLowerCase() === name.toLowerCase());
  const toggle = (name: string, kind: AccountKind): void => setAccounts((x) => (has(name) ? x.filter((r) => r.name.toLowerCase() !== name.toLowerCase()) : [...x, { name, kind, balance: '' }]));
  const typed = find.trim();
  const exact = ALL_CHOICES.some((c) => c.name.toLowerCase() === typed.toLowerCase()) || has(typed);
  // Names that start with what was typed come first, then names with a word that starts with it, then names that contain it.
  const rank = (name: string): number => { const n = name.toLowerCase(), q = typed.toLowerCase(); return n.startsWith(q) ? 0 : n.split(/[\s&]+/).some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : 3; };
  const suggestions = (typed
    ? ALL_CHOICES.filter((c) => !has(c.name) && rank(c.name) < 3).sort((x, y) => rank(x.name) - rank(y.name))
    : POPULAR.filter((c) => !has(c.name))).slice(0, 8);
  const pick = (c: Choice): void => { toggle(c.name, c.kind); setFind(''); };
  const addTyped = (): void => { if (typed && !has(typed)) setAccounts((x) => [...x, { name: typed, kind: otherKind, balance: '' }]); setFind(''); };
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
            <div className="sec-text" style={{ marginTop: 4 }}>Start typing your bank or payment app and pick it from the suggestions. You can add or change them later.</div>
            <input className="fx" style={{ marginTop: 14 }} type="search" autoComplete="off" placeholder="Type a bank or payment app" aria-label="Find your account" value={find}
              onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const first = suggestions[0]; if (first) pick(first); else addTyped(); } }} />
            <div className="suggest" role="listbox" aria-label="Suggestions">
              {suggestions.map((c) => (
                <button type="button" role="option" aria-selected="false" key={c.name} className="sug" onClick={() => pick(c)}>
                  <span>{c.name}</span><span className="sub">{KIND_LABEL[c.kind]}</span>
                </button>
              ))}
              {typed && !exact && !suggestions.some((c) => rank(c.name) === 0) && (
                <div className="sug-new">
                  <span>Add “{typed}” as</span>
                  <div className="seg" role="radiogroup" aria-label="Kind of account">
                    {(['bank', 'cash', 'wallet'] as const).map((k) => <button type="button" key={k} role="radio" aria-checked={otherKind === k} className={otherKind === k ? 'on' : ''} onClick={() => setOtherKind(k)}>{KIND_LABEL[k]}</button>)}
                  </div>
                  <button type="button" className="btn quiet block" onClick={addTyped}>Add {typed}</button>
                </div>
              )}
            </div>
            {UPI_APP.test(typed) && <div className="cap" style={{ marginTop: 8 }}>Google Pay, PhonePe and BHIM pay from your bank, so choose that bank. Apps that hold money themselves, like Amazon Pay and Paytm Wallet, are in the list.</div>}
            {named.length > 0 && (
              <>
                <div className="title-lg" style={{ marginTop: 24 }}>What each one holds today</div>
                <div className="sec-text" style={{ marginTop: 4 }}>Check your bank app or count your cash. Leave one empty if you are not sure; your first balance check will correct it.</div>
                {accounts.map((a, i) => (
                  <div className="mrow" key={a.name}>
                    <span style={{ width: '44%', fontWeight: 700 }}>{a.name}<span className="sub">{KIND_LABEL[a.kind]}</span></span>
                    <input className="fx" style={{ width: '44%', minHeight: 36 }} inputMode="decimal" placeholder="₹0" aria-label={`${a.name} balance`} value={a.balance} onChange={(e) => setAccounts((x) => x.map((r, j) => (j === i ? { ...r, balance: e.target.value } : r)))} />
                    <button type="button" className="ibtn" aria-label={`Remove ${a.name}`} onClick={() => toggle(a.name, a.kind)}>{Icon.close}</button>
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
