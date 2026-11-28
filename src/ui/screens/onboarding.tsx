import { useState, type ReactNode } from 'react';
import type { AccountKind } from '../../domain/model';
import { useApp } from '../app-context';
import { Toggle } from '../components';
import { parseRupeesInput } from '../format';
import type { Nav } from '../router';

interface AccountRow { name: string; kind: AccountKind; balance: string }
interface PayRow { name: string; amount: string; day: string; varies: boolean; on: boolean; type: 'expense' | 'seettu_instalment'; account: string; category?: string }

const ACCOUNTS: AccountRow[] = [
  { name: 'HDFC Bank', kind: 'bank', balance: '' }, { name: 'Indian Bank', kind: 'bank', balance: '' },
  { name: 'Cash', kind: 'cash', balance: '' }, { name: 'Amazon Pay', kind: 'wallet', balance: '' },
];
// Starting suggestions from the owner's own situation; every one can be changed or switched off.
const PAYMENTS: PayRow[] = [
  { name: 'Rent', amount: '6500', day: '5', varies: false, on: true, type: 'expense', account: 'HDFC Bank' },
  { name: 'Mobile EMI', amount: '4600', day: '10', varies: false, on: true, type: 'expense', account: 'Indian Bank', category: 'Mobile' },
  { name: 'Recharges', amount: '1000', day: '28', varies: true, on: true, type: 'expense', account: 'Indian Bank', category: 'Recharges' },
  { name: 'Seettu', amount: '10000', day: '25', varies: true, on: true, type: 'seettu_instalment', account: 'HDFC Bank' },
  { name: 'Sangam', amount: '5000', day: '15', varies: true, on: true, type: 'expense', account: 'HDFC Bank', category: 'Sangam' },
];

export function Onboarding({ nav }: { nav: Nav }): ReactNode {
  const { repo, run } = useApp();
  const [step, setStep] = useState(0);
  const [accounts, setAccounts] = useState<AccountRow[]>(ACCOUNTS);
  const [payments, setPayments] = useState<PayRow[]>(PAYMENTS);
  const [voice, setVoice] = useState(true);
  const [busy, setBusy] = useState(false);
  const badBalance = accounts.some((a) => a.balance.trim() !== '' && parseRupeesInput(a.balance, { allowZero: true }) === null);
  const named = accounts.filter((a) => a.name.trim());

  const finish = (v: boolean): void => {
    setBusy(true);
    void run(async () => {
      await repo.setup({
        accounts: named.map((a) => ({ name: a.name, kind: a.kind, openingBalance: a.balance.trim() ? (parseRupeesInput(a.balance, { allowZero: true }) ?? 0) : 0 })),
        recurring: payments.filter((p) => p.on && p.name.trim()).map((p) => ({
          name: p.name, defaultAmount: parseRupeesInput(p.amount, { allowZero: true }) ?? 0, amountVaries: p.varies,
          dueDay: Number(p.day) || 1, accountName: p.account, type: p.type, ...(p.category ? { categoryName: p.category } : {}),
        })),
      });
      await repo.saveSettings({ voiceEnabled: v });
      nav.replace('/');
    }).finally(() => setBusy(false));
  };

  return (
    <div className="content">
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
            <div className="title-lg" style={{ marginTop: 14 }}>Money you have today</div>
            <div className="sec-text" style={{ marginTop: 4 }}>Enter what each account holds right now. You can leave one empty for ₹0.</div>
            {accounts.map((a, i) => (
              <div className="mrow" key={i}>
                <input className="fx" style={{ width: '48%', minHeight: 36 }} aria-label="Account name" maxLength={60} value={a.name} onChange={(e) => setAccounts((x) => x.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))} />
                <input className="fx" style={{ width: '48%', minHeight: 36 }} inputMode="decimal" placeholder="₹0" aria-label={`${a.name} balance`} value={a.balance} onChange={(e) => setAccounts((x) => x.map((r, j) => (j === i ? { ...r, balance: e.target.value } : r)))} />
              </div>
            ))}
            <div className="cap" style={{ marginTop: 8 }}>The Amazon Pay balance is kept separate from your bank and cash total.</div>
            {badBalance && <div className="msg-err">One of the amounts is not a valid number.</div>}
            <button type="button" className="btn primary block" style={{ marginTop: 20 }} disabled={badBalance || named.length === 0} onClick={() => setStep(2)}>Next</button>
          </>
        )}
        {step === 2 && (
          <>
            <div className="cap">Step 2 of 3</div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: '66%' }} /></div>
            <div className="title-lg" style={{ marginTop: 14 }}>What you pay every month</div>
            <div className="rows" style={{ marginTop: 8 }}>
              {payments.map((p, i) => (
                <div className="row" key={i} style={{ flexWrap: 'wrap' }}>
                  <div style={{ flex: 1 }}>{p.name}<span className="sub">{p.varies ? 'Amount varies' : 'Fixed'}, due on day {p.day}</span></div>
                  <Toggle on={p.on} onChange={(v) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, on: v } : r)))} label={`Include ${p.name}`} />
                  {p.on && (
                    <div className="two" style={{ width: '100%', marginTop: 6 }}>
                      <input className="fx" style={{ minHeight: 36 }} inputMode="decimal" aria-label={`${p.name} amount`} value={p.amount} onChange={(e) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))} />
                      <input className="fx" style={{ minHeight: 36 }} inputMode="numeric" aria-label={`${p.name} due day`} value={p.day} onChange={(e) => setPayments((x) => x.map((r, j) => (j === i ? { ...r, day: e.target.value.replace(/\D/g, '').slice(0, 2) } : r)))} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="cap" style={{ marginTop: 8 }}>For a seettu, enter the share you usually pay yourself. You can add more payments later.</div>
            <button type="button" className="btn primary block" style={{ marginTop: 20 }} onClick={() => setStep(3)}>Next</button>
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
