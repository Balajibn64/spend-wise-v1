import { useMemo, useRef, useState, type ReactNode } from 'react';
import { formatRupees, shortDate } from '../format';
import {
  NEW_PREFIX, applyImport, buildPlan, collectNames, detectDateOrder, guessMapping, normalizeName, readTable, suggestMaps, tidyPath, undoImport,
  type DateOrder, type FieldKey, type FoundNames, type ImportMaps, type ImportPlan, type Mapping, type RowType, type Table,
} from '../../data/importer';
import { useApp } from '../app-context';
import { AccountOptions, CategoryOptions, Field, Screen, Select, Toggle } from '../components';
import { Icon } from '../icons';
import type { Nav } from '../router';

const FIELDS: [FieldKey, string, boolean][] = [
  ['date', 'Date', true], ['amount', 'Amount', true], ['type', 'Spending or income', false], ['category', 'Category', false],
  ['subcategory', 'Subcategory', false], ['account', 'Account', false], ['note', 'Note', false],
];

const STEPS = 4;

/** The title on the header band, with where you are in the four steps. */
function Head({ title, step, note }: { title: string; step?: number; note?: string }): ReactNode {
  return (
    <div className="wiz-head">
      <h1 className="title-lg">{title}</h1>
      {step !== undefined && (
        <div className="wiz-step"><span>Step {step} of {STEPS}</span><span className="wiz-bars" aria-hidden="true">{Array.from({ length: STEPS }, (_, i) => <i key={i} className={i < step ? 'on' : ''} />)}</span></div>
      )}
      {note && <div className="wiz-note">{note}</div>}
    </div>
  );
}

type NameState = 'match' | 'new' | 'skip';
const STATE_LABEL: Record<NameState, string> = { match: 'Matched', new: 'New', skip: 'Skipped' };

/** One name from the file, what it is matched to, and the choice, with the choice on its own line so long names fit. */
function NameRow({ name, state, children }: { name: string; state: NameState; children: ReactNode }): ReactNode {
  return (
    <div className="mrow2">
      <div className="top"><span className="name">{name}</span><span className={`state ${state}`}>{STATE_LABEL[state]}</span></div>
      {children}
    </div>
  );
}

const stateOf = (value: string | null | undefined, skipWhenEmpty = true): NameState =>
  !value ? (skipWhenEmpty ? 'skip' : 'match') : value.startsWith(NEW_PREFIX) ? 'new' : 'match';

export function ImportWizard({ nav }: { nav: Nav }): ReactNode {
  const { repo, accounts, categories, entries, imports, settings, run, showToast } = useApp();
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState('');
  const [table, setTable] = useState<Table | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [order, setOrder] = useState<DateOrder>('DMY');
  const [signMeans, setSignMeans] = useState(true);
  const [found, setFound] = useState<FoundNames | null>(null);
  const [maps, setMaps] = useState<ImportMaps>({ accounts: {}, categories: {}, types: {} });
  const [defaultAccount, setDefaultAccount] = useState(settings.defaultAccountId || accounts[0]?.id || '');
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [tab, setTab] = useState<'ready' | 'dup' | 'problem'>('ready');
  const [includeDups, setIncludeDups] = useState(false);
  const [result, setResult] = useState<{ id: string; count: number; spending: number; income: number; transfers: number; skipped: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cols = table?.headers ?? [];
  const sample = useMemo(() => (table ? table.rows.slice(0, 3) : []), [table]);

  const onFile = (f: File): void => void run(async () => {
    setBusy(true);
    try {
      const t = await readTable(f);
      const g = guessMapping(t.headers);
      setTable(t); setFileName(f.name); setMapping(g);
      setOrder(g.date !== undefined ? detectDateOrder(t.rows.map((r) => r[g.date as number])) : 'DMY');
      setSignMeans(g.type === undefined); setStep(2);
    } finally { setBusy(false); }
  });

  const toNames = (): void => void run(async () => {
    if (!table) return;
    if (mapping.date === undefined || mapping.amount === undefined) throw new Error('Choose the date and amount columns.');
    const f = collectNames(table, mapping);
    setFound(f); setMaps(suggestMaps(f, accounts, categories)); setStep(3);
  });
  const toCheck = (): void => void run(async () => {
    if (!table) return;
    const p = buildPlan(table, { mapping, dateOrder: order, maps, defaultAccountId: defaultAccount, signMeansType: signMeans }, accounts, entries);
    setPlan(p); setTab('ready'); setIncludeDups(false); setStep(4);
  });
  const doImport = (): void => void run(async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const rows = [...plan.ready, ...(includeDups ? plan.duplicates : [])];
      const batch = await applyImport(repo, rows, fileName);
      setResult({ id: batch.id, count: rows.length, spending: rows.filter((r) => r.entry.type === 'expense').length, income: rows.filter((r) => r.entry.type === 'income').length, transfers: rows.filter((r) => r.entry.type === 'transfer').length, skipped: plan.problems.length + plan.skipped + (includeDups ? 0 : plan.duplicates.length) });
      setStep(5);
    } finally { setBusy(false); }
  });

  const back = (): void => (step === 1 ? nav.back('/settings') : setStep(step - 1));
  const colSelect = (field: FieldKey): ReactNode => (
    <Select label={field} value={mapping[field] === undefined ? '' : String(mapping[field])} onChange={(v) => setMapping((m) => { const n = { ...m }; if (v === '') delete n[field]; else n[field] = Number(v); return n; })}>
      <option value="">Not in the file</option>{cols.map((c, i) => <option key={i} value={i}>{c || `Column ${i + 1}`}</option>)}
    </Select>
  );
  const cell = (r: unknown[], f: FieldKey): string => (mapping[f] === undefined ? '' : String(r[mapping[f] as number] ?? ''));

  const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
  const importCount = plan ? plan.ready.length + (includeDups ? plan.duplicates.length : 0) : 0;
  const footer = (label: string, onClick: () => void, disabled = false): ReactNode => (
    <div className="savebar"><button type="button" className="btn primary block" disabled={disabled} onClick={onClick}>{label}</button></div>
  );

  return (
    <>
      <Screen>
        <button type="button" className="back" onClick={back}><span className="chev">{Icon.back}</span>{step === 1 ? 'Settings' : step === 5 ? 'Settings' : 'Back'}</button>

        {step === 1 && (
          <>
            <Head title="Import data" step={1} note="Bring in past entries from Money Manager or any other app or spreadsheet." />
            <button type="button" className="dropzone" onClick={() => fileRef.current?.click()}>
              <span className="dz-ico" aria-hidden="true">{Icon.sheet}</span>
              <b>Money Manager export, CSV or Excel</b>
              <span className="cap">.csv and .xlsx files work</span>
            </button>
            <input ref={fileRef} type="file" accept=".csv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
            <button type="button" className="btn primary block" style={{ marginTop: 12 }} disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Reading…' : 'Choose a file'}</button>
            <div className="banner block" style={{ marginTop: 14 }}>The file is read on this phone and is not uploaded anywhere. Your balances stay as they are today.</div>
            {imports.filter((i) => !i.undoneAt).length > 0 && (
              <div className="sect">
                <div className="sect-h"><h2 className="t-title">Earlier imports</h2></div>
                <div className="group">{imports.filter((i) => !i.undoneAt).map((i) => (
                  <div className="row" key={i.id}><div><span className="w7">{i.fileName}</span><span className="sub">{i.entryCount} entries, {shortDate(i.importedAt.slice(0, 10))}</span></div>
                    <button type="button" className="btn secondary small" onClick={() => void run(async () => { await undoImport(repo, i.id); showToast('Import undone. Starting balances restored.'); })}>Undo</button></div>
                ))}</div>
              </div>
            )}
          </>
        )}

        {step === 2 && table && (
          <>
            <Head title="Match your columns" step={2} note={`${fileName}, ${count(table.rows.length, 'row')} found`} />
            <div className="group">
              {FIELDS.map(([f, label, req]) => (
                <div className="mrow2" key={f}>
                  <div className="top"><span className="name">{label}</span>{req ? <span className="state new">Required</span> : mapping[f] === undefined ? <span className="state skip">Not used</span> : <span className="state match">Matched</span>}</div>
                  {colSelect(f)}
                </div>
              ))}
            </div>
            <Field label="Dates are written as"><Select value={order} onChange={(v) => setOrder(v as DateOrder)}><option value="DMY">Day first (31/12/2026)</option><option value="MDY">Month first (12/31/2026)</option><option value="YMD">Year first (2026-12-31)</option></Select></Field>
            {mapping.type === undefined && (
              <div className="group" style={{ marginTop: 14 }}>
                <div className="togrow"><span>Negative amounts are spending, positive are income</span><Toggle on={signMeans} onChange={setSignMeans} label="Negative amounts are spending" /></div>
              </div>
            )}
            <div className="sect"><div className="sect-h"><h2 className="t-title">First three rows</h2></div>
              <div className="tbl"><div className="th"><span>Date</span><span>Amount</span><span>Category</span><span>Account</span></div>
                {sample.map((r, i) => <div key={i}><span>{cell(r, 'date')}</span><span>{cell(r, 'amount')}</span><span>{cell(r, 'category')}</span><span>{cell(r, 'account')}</span></div>)}</div>
            </div>
          </>
        )}

        {step === 3 && found && (
          <>
            <Head title="Match names" step={3} note={[found.accounts.length ? count(found.accounts.length, 'account') : '', found.categories.length ? count(found.categories.length, 'category', 'categories') : '', found.types.length ? count(found.types.length, 'type') : ''].filter(Boolean).join(', ') + ' in the file'} />
            {mapping.account === undefined && <Field label="Money in these rows came from"><Select value={defaultAccount} onChange={setDefaultAccount}><AccountOptions accounts={accounts} /></Select></Field>}
            {found.accounts.length > 0 && (
              <div className="sect" style={{ marginTop: 18 }}><div className="sect-h"><h2 className="t-title">Accounts</h2></div>
                <div className="group">{found.accounts.map((n) => (
                  <NameRow key={n} name={normalizeName(n) || n} state={stateOf(maps.accounts[n])}>
                    <Select label={n} value={maps.accounts[n] ?? ''} onChange={(v) => setMaps((m) => ({ ...m, accounts: { ...m.accounts, [n]: v || null } }))}><option value="">Skip these rows</option><AccountOptions accounts={accounts} /><option value={`${NEW_PREFIX}${normalizeName(n) || n}`}>Add “{normalizeName(n) || n}” as a new account</option></Select>
                  </NameRow>
                ))}</div>
              </div>
            )}
            {found.categories.length > 0 && (
              <div className="sect"><div className="sect-h"><h2 className="t-title">Categories</h2></div>
                <div className="group">{found.categories.map((n) => (
                  <NameRow key={n} name={tidyPath(n) || n} state={stateOf(maps.categories[n], false)}>
                    <Select label={n} value={maps.categories[n] ?? ''} onChange={(v) => setMaps((m) => ({ ...m, categories: { ...m.categories, [n]: v || null } }))}><option value="">No category</option><CategoryOptions categories={categories} /><option value={`${NEW_PREFIX}${tidyPath(n)}`}>Create “{tidyPath(n)}”</option></Select>
                  </NameRow>
                ))}</div>
              </div>
            )}
            {found.types.length > 0 && (
              <div className="sect"><div className="sect-h"><h2 className="t-title">Types</h2></div>
                <div className="group">{found.types.map((n) => (
                  <NameRow key={n} name={n} state={(maps.types[n] ?? 'skip') === 'skip' ? 'skip' : 'match'}>
                    <Select label={n} value={maps.types[n] ?? 'skip'} onChange={(v) => setMaps((m) => ({ ...m, types: { ...m.types, [n]: v as RowType } }))}><option value="expense">Spending</option><option value="income">Income</option><option value="transfer">Transfer</option><option value="skip">Skip these rows</option></Select>
                  </NameRow>
                ))}</div>
              </div>
            )}
          </>
        )}

        {step === 4 && plan && (
          <>
            <Head title="Check and import" step={4} note={`${count(plan.ready.length + plan.duplicates.length + plan.problems.length + plan.skipped, 'row')} found`} />
            <div className="tiles">
              <div className="tile"><div className="cap">Ready</div><div className="t-amount-lg pos">{plan.ready.length}</div></div>
              <div className="tile"><div className="cap">Need attention</div><div className={`t-amount-lg${plan.problems.length ? ' neg' : ''}`}>{plan.problems.length}</div></div>
            </div>
            {plan.skipped > 0 && <div className="cap" style={{ margin: '10px 4px 0' }}>{count(plan.skipped, 'row')} left out by your choices.</div>}
            <div className="seg" role="group" aria-label="Which rows to show" style={{ marginTop: 14 }}>
              {([['ready', `Ready ${plan.ready.length}`], ['dup', `Duplicates ${plan.duplicates.length}`], ['problem', `Attention ${plan.problems.length}`]] as const).map(([k, l]) => <button type="button" key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
            </div>
            {tab === 'dup' && plan.duplicates.length > 0 && (
              <div className="group" style={{ marginTop: 12 }}>
                <div className="togrow"><span>Import the duplicates too<span className="sub">They look the same as entries you already have.</span></span><Toggle on={includeDups} onChange={setIncludeDups} label="Import the duplicates too" /></div>
              </div>
            )}
            {tab !== 'problem' && (tab === 'ready' ? plan.ready : plan.duplicates).length === 0 && <div className="muted" style={{ marginTop: 14 }}>{tab === 'ready' ? 'No rows are ready yet.' : 'No duplicates found.'}</div>}
            {tab === 'problem' && plan.problems.length === 0 && <div className="muted" style={{ marginTop: 14 }}>Every row could be read.</div>}
            <div className="group" style={{ marginTop: 12 }}>
              {(tab === 'ready' ? plan.ready : tab === 'dup' ? plan.duplicates : []).slice(0, 50).map((r) => (
                <div className="row" key={r.row}><div><span className="w7">{r.entry.description}</span><span className="sub">Row {r.row}, {shortDate(r.entry.date)}, {accounts.find((a) => a.id === r.entry.accountId)?.name}</span></div><span className={`amt ${r.entry.type === 'expense' ? 'neg' : r.entry.type === 'income' ? 'pos' : 'mut'}`}>{formatRupees(r.entry.type === 'expense' ? -r.entry.amount : r.entry.amount)}</span></div>
              ))}
              {tab === 'problem' && plan.problems.slice(0, 100).map((p) => <div className="row" key={p.row}><div><span className="w7">Row {p.row}</span><span className="sub">{p.reason}</span></div></div>)}
            </div>
            {tab !== 'problem' && (tab === 'ready' ? plan.ready : plan.duplicates).length > 50 && <div className="cap" style={{ marginTop: 8 }}>Showing the first 50.</div>}
            <div className="cap" style={{ marginTop: 10 }}>Nothing is saved until you import. Rows that need attention are left out.</div>
          </>
        )}

        {step === 5 && result && (
          <div className="done">
            <span className="done-ico" aria-hidden="true">{Icon.check}</span>
            <h1 className="title-lg">{result.count} entries imported</h1>
            <div className="group" style={{ marginTop: 18, textAlign: 'left' }}>
              <div className="row"><span>Spending</span><span className="amt">{result.spending}</span></div>
              <div className="row"><span>Income</span><span className="amt">{result.income}</span></div>
              <div className="row"><span>Transfers</span><span className="amt">{result.transfers}</span></div>
              <div className="row"><span>Skipped</span><span className="amt">{result.skipped}</span></div>
            </div>
            <div className="banner block" style={{ marginTop: 14, textAlign: 'left' }}>Your account balances stay as they are today.</div>
            <button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={() => nav.go('/entries')}>View imported entries</button>
            <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => void run(async () => { await undoImport(repo, result.id); showToast('Import undone. Starting balances restored.'); nav.go('/settings'); })}>Undo this import</button>
          </div>
        )}
      </Screen>
      {step === 2 && footer('Next', toNames, mapping.date === undefined || mapping.amount === undefined)}
      {step === 3 && footer('Next', toCheck)}
      {step === 4 && plan && footer(`Import ${importCount} ${importCount === 1 ? 'entry' : 'entries'}`, doImport, busy || importCount === 0)}
    </>
  );
}
