import { useId, useState, type ReactNode } from 'react';
import type { ISODate } from '../domain/dates';
import { useOnce } from './once';
import type { Entry, EntryType } from '../domain/model';
import type { Paise } from '../domain/money';
import { MAX_NOTE, type EntryInput } from '../domain/validate';
import { AppError } from '../data/repository';
import { useApp } from './app-context';
import { AccountOptions, Field, Select, Sheet, Toggle } from './components';
import { CategoryPicker } from './category-picker';
import { parseRupeesInput, toInputText } from './format';
import { AmountInput } from './calculator';

/** What the Edit screen works with: text as typed, so the user can fix it before it is checked. */
export interface Draft {
  type: EntryType;
  amountText: string;
  description: string;
  note: string;
  isSalary: boolean;
  categoryId: string;
  accountId: string;
  toAccountId: string;
  date: ISODate;
  personName: string;
  split: boolean;
  othersShareText: string;
}

const EDITABLE_TYPES: EntryType[] = ['expense', 'income', 'family_support', 'reward', 'transfer', 'lend', 'repayment', 'pass_through_in'];
const LABELS: Partial<Record<EntryType, string>> = {
  expense: 'Expense', income: 'Income', family_support: 'Family support', reward: 'Reward', transfer: 'Transfer', lend: 'Lent to someone',
  repayment: 'Repayment received', pass_through_in: 'Money sent to hold for someone',
};
const NEEDS_PERSON: EntryType[] = ['lend', 'repayment', 'pass_through_in'];

export function draftFromEntry(e: Entry, people: { id: string; name: string }[]): Draft {
  return {
    type: e.type, amountText: toInputText(e.amount), description: e.description, note: e.note ?? '', isSalary: e.isSalary === true, categoryId: e.categoryId ?? '',
    accountId: e.accountId ?? '', toAccountId: e.toAccountId ?? '', date: e.date,
    personName: people.find((p) => p.id === e.personId)?.name ?? '', split: (e.othersShare ?? 0) > 0,
    othersShareText: e.othersShare ? toInputText(e.othersShare) : '',
  };
}

/** Check the draft and turn it into a real entry. Creates the person if they are new. */
export async function draftToInput(d: Draft, resolvePerson: (name: string) => Promise<string>): Promise<EntryInput> {
  const amount = parseRupeesInput(d.amountText);
  if (amount === null) throw new AppError('Enter an amount above ₹0.');
  let othersShare: Paise | undefined;
  if (d.type === 'expense' && d.split) {
    const s = parseRupeesInput(d.othersShareText, { allowZero: true });
    if (s === null) throw new AppError('Enter their share as an amount.');
    othersShare = s;
  }
  const needsPerson = NEEDS_PERSON.includes(d.type) || (othersShare ?? 0) > 0;
  const personId = needsPerson ? await resolvePerson(d.personName) : undefined;
  return {
    type: d.type, date: d.date, amount, description: d.description,
    isSalary: d.type === 'income' && d.isSalary, // off clears the mark when an entry is edited; saving drops it
    note: d.note, // an empty note clears the old one when an entry is edited; saving drops it
    ...(d.type === 'set_aside' || d.type === 'fund_release' ? {} : { accountId: d.accountId }),
    ...(d.type === 'transfer' ? { toAccountId: d.toAccountId } : {}),
    ...(d.type === 'expense' && d.categoryId ? { categoryId: d.categoryId } : {}),
    ...(personId ? { personId } : {}),
    ...(othersShare !== undefined ? { othersShare } : {}),
  };
}

/** The fields of one entry, used inline on Add and inside the edit sheet. */
export function EntryFields({ d, set }: { d: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void }): ReactNode {
  const { accounts, categories, peopleList, repo, run } = useApp();
  const amount = parseRupeesInput(d.amountText);
  const share = d.split ? parseRupeesInput(d.othersShareText, { allowZero: true }) : 0;
  const yours = amount !== null && share !== null && share <= amount ? amount - share : null;
  const listId = `people-${useId()}`;
  return (
    <>
      <Field label="Amount, in rupees">
        <AmountInput className="fx amount-field" value={d.amountText} onChange={(v) => set('amountText', v)} />
      </Field>
      <Field label="Type"><Select value={d.type} onChange={(v) => set('type', v as EntryType)}>{EDITABLE_TYPES.map((t) => <option key={t} value={t}>{LABELS[t]}</option>)}</Select></Field>
      <Field label="What for"><input className="fx" maxLength={200} value={d.description} onChange={(e) => set('description', e.target.value)} /></Field>
      {d.type === 'expense' && (
        <div className="field"><span className="lbl">Category</span>
          <CategoryPicker value={d.categoryId} categories={categories} onChange={(id) => set('categoryId', id)}
            onCreate={async (name, parentId) => { const made = await run(() => repo.createCategory(name, parentId)); if (!made) throw new AppError('The category could not be added.'); return made; }} />
        </div>
      )}
      <div className="two">
        <Field label={d.type === 'transfer' ? 'From' : d.type === 'expense' || d.type === 'lend' ? 'Paid from' : 'Into'}><Select value={d.accountId} onChange={(v) => set('accountId', v)}><AccountOptions accounts={accounts} /></Select></Field>
        <Field label="Date"><input className="fx" type="date" value={d.date} max="2100-12-31" onChange={(e) => set('date', e.target.value)} /></Field>
      </div>
      {d.type === 'transfer' && <Field label="To"><Select value={d.toAccountId} onChange={(v) => set('toAccountId', v)}><option value="">Choose</option><AccountOptions accounts={accounts} /></Select></Field>}
      {NEEDS_PERSON.includes(d.type) && (
        <Field label="Person"><input className="fx" list={listId} maxLength={60} value={d.personName} onChange={(e) => set('personName', e.target.value)} /></Field>
      )}
      {d.type === 'expense' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, gap: 12 }}>
            <span>Someone else paid part of this</span><Toggle on={d.split} onChange={(v) => set('split', v)} label="Someone else paid part of this" />
          </div>
          {d.split && (
            <div className="two">
              <Field label="Who"><input className="fx" list={listId} maxLength={60} value={d.personName} onChange={(e) => set('personName', e.target.value)} /></Field>
              <Field label="Their share"><AmountInput className="fx" value={d.othersShareText} onChange={(v) => set('othersShareText', v)} /></Field>
            </div>
          )}
          {d.split && yours !== null && <div className="banner" style={{ display: 'block', marginTop: 12 }}>Your share is <b style={{ color: 'var(--text)' }}>₹{yours / 100}</b>.</div>}
        </>
      )}
      {d.type === 'income' && (
        <div className="card" style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>This is my salary<span className="sub" style={{ display: 'block', color: 'var(--muted)', fontSize: '.875rem' }}>It starts a new pay cycle for your monthly figures.</span></span>
          <Toggle on={d.isSalary} onChange={(v) => set('isSalary', v)} label="This is my salary" />
        </div>
      )}
      <Field label="Note (optional)"><textarea className="fx note" rows={3} maxLength={MAX_NOTE} placeholder="Anything you want to remember about this" value={d.note} onChange={(e) => set('note', e.target.value)} /></Field>
      <datalist id={listId}>{peopleList.map((p) => <option key={p.id} value={p.name} />)}</datalist>
    </>
  );
}

export function EditSheet({ title, initial, onSave, onDelete, deleteLabel = 'Delete', onClose }: {
  title: string; initial: Draft; onSave: (d: Draft) => Promise<void>; onDelete?: () => Promise<void>; deleteLabel?: string; onClose: () => void;
}): ReactNode {
  const { run } = useApp();
  const [d, setD] = useState<Draft>(initial);
  const { busy, once } = useOnce();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]): void => setD((x) => ({ ...x, [k]: v }));
  return (
    <Sheet title={title} onClose={onClose}>
      <EntryFields d={d} set={set} />
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={busy}
        onClick={() => once(() => run(() => onSave(d)))}>Save</button>
      {onDelete && <button type="button" className="btn danger block" style={{ marginTop: 10 }} onClick={() => void run(onDelete)}>{deleteLabel}</button>}
    </Sheet>
  );
}
