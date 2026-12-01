import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { parseEntries, type ParsedItem } from '../../domain/parser';
import { speech } from '../../domain/spoken';
import { useOnce } from '../once';
import { bestHeard } from '../../domain/voice';
import { formatRupees, parseRupeesInput, shortDate, toInputText } from '../format';
import type { Category } from '../../domain/model';
import type { EntryInput } from '../../domain/validate';
import { AppError } from '../../data/repository';
import { log } from '../../data/logger';
import { useApp } from '../app-context';
import { Select, Sheet, TYPE_LABEL, accountName, categoryLabel } from '../components';
import type { EntryType } from '../../domain/model';
import { draftToInput, EditSheet, EntryFields, type Draft } from '../entry-form';
import { Icon } from '../icons';
import { CalcSheet } from '../calculator';
import { Coin, categoryLook, entryLook, type Look } from '../look';
import type { Nav } from '../router';

/* ---- browser speech recognition, typed just enough for what we use ---- */
interface Recognition {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { length: number }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
}
type RecognitionCtor = new () => Recognition;
const getRecognition = (): RecognitionCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Coin for a non-spending entry kind, taken from a throwaway entry so it matches the rest of the app. */
const kindLook = (type: EntryType): Look => entryLook({ id: '', date: '', type, amount: 0, description: '', createdAt: '' }, []);

/** A plain-words reason for each way the browser's speech recognition can fail. The code is kept in the message so a failure can be told apart. */
export function voiceProblem(code: string): string {
  switch (code) {
    case 'not-allowed': case 'service-not-allowed': return 'Microphone access is off. Allow it in the browser settings, or type your entry.';
    case 'no-speech': return 'I didn’t hear anything. Try again.';
    case 'network': return 'Voice needs an internet connection, because Chrome sends the audio to Google to read it. Check your connection, or type your entry.';
    case 'audio-capture': return 'No microphone was found, or another app is using it. Type your entry instead.';
    default: return `Voice didn’t work this time (${code}). Try again, or type your entry.`;
  }
}

function ListeningSheet({ pick, onDone, onClose }: { pick: (guesses: string[]) => string; onDone: (text: string) => void; onClose: () => void }): ReactNode {
  const [heard, setHeard] = useState('');
  const guesses = useRef<string[]>([]);
  const [problem, setProblem] = useState<string | null>(() => (getRecognition() ? null : 'Voice isn’t available in this browser. Type your entry instead.'));
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'starting' | 'listening' | 'ended'>('starting');
  const rec = useRef<Recognition | null>(null);
  useEffect(() => {
    const Ctor = getRecognition();
    if (!Ctor) return;
    const r = new Ctor();
    let gotSpeech = false, failed = false, retriedLang = false;
    r.lang = 'en-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 5;
    r.onstart = () => setPhase('listening');
    r.onresult = (e) => {
      gotSpeech = true;
      const results = Array.from(e.results);
      // Guess number j of the whole sentence is guess j of every part, or the favourite where a part has fewer guesses.
      guesses.current = Array.from({ length: 5 }, (_v, j) => results.map((x) => (x[j] ?? x[0])?.transcript ?? '').join(' ').trim()).filter((g, j, all) => g && all.indexOf(g) === j);
      setHeard(speech(guesses.current[0] ?? ''));
    };
    r.onerror = (e) => {
      log.warn('voice', `Recognition error: ${e.error}`);
      if (e.error === 'aborted') return; // we stopped it ourselves
      if (e.error === 'language-not-supported' && !retriedLang) { retriedLang = true; r.lang = 'en-US'; try { r.start(); return; } catch { /* fall through to the message */ } }
      failed = true;
      setProblem(voiceProblem(e.error));
    };
    r.onend = () => { setPhase('ended'); if (!gotSpeech && !failed) setProblem(voiceProblem('no-speech')); };
    rec.current = r;
    const starter = window.setTimeout(() => {
      try { r.start(); } catch (e) { log.error('voice', e); failed = true; setProblem('Voice didn’t start. Try again, or type your entry.'); }
    }, 0);
    return () => { window.clearTimeout(starter); r.onend = null; try { r.abort(); } catch { /* already stopped */ } };
  }, [attempt]);
  const retry = (): void => { setProblem(null); setHeard(''); guesses.current = []; setPhase('starting'); setAttempt((n) => n + 1); };
  return (
    <Sheet title="Listening" onClose={onClose}>
      {(() => {
        const live = !problem && phase === 'listening';
        const status = problem ? 'Voice isn’t working' : phase === 'starting' ? 'Getting the microphone ready' : live ? (heard ? 'Listening, keep going' : 'Listening, speak now') : 'Got it. Check the words, then tap Done';
        return (
          <div className="listen">
            <div className={`mic${live ? ' live' : ''}${problem ? ' off' : ''}`} aria-hidden="true"><i /><i /><span>{Icon.mic}</span></div>
            <div className="status" aria-live="polite">{status}</div>
            {problem
              ? <div className="errbox" role="alert">{problem}</div>
              : (
                <div className="heard" aria-live="polite">
                  {heard ? <q>{heard}</q> : <span className="hint">Say it the way you would type it:<br />“20 for tea, 100 for petrol”<br />“lent Ravi 500”</span>}
                </div>
              )}
            <div className="two">
              <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
              {problem && getRecognition()
                ? <button type="button" className="btn primary" onClick={retry}>Try again</button>
                : <button type="button" className="btn primary" disabled={!heard} onClick={() => { try { rec.current?.stop(); } catch { /* ignore */ } onDone(guesses.current.length ? pick(guesses.current) : heard); }}>Done</button>}
            </div>
            {!problem && phase === 'ended' && heard && <button type="button" className="link again" onClick={retry}>Say it again</button>}
          </div>
        );
      })()}
    </Sheet>
  );
}

function NewCategorySheet({ name, categories, onCreate, onUse, onClose }: {
  name: string; categories: Category[]; onCreate: (name: string, parentId?: string) => void; onUse: (id: string) => void; onClose: () => void;
}): ReactNode {
  const [text, setText] = useState(name);
  const [parent, setParent] = useState('');
  const mains = categories.filter((c) => !c.parentId && !c.archived);
  return (
    <Sheet title="New category?" onClose={onClose}>
      <div className="muted" style={{ marginTop: 6 }}>“{name}” doesn’t match any category.</div>
      <label style={{ display: 'block' }}><span className="lbl">Name</span><input className="fx" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label style={{ display: 'block' }}><span className="lbl">Put it under</span>
        <Select value={parent} onChange={setParent}><option value="">No main category</option>{mains.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={!text.trim()} onClick={() => onCreate(text, parent || undefined)}>Create category</button>
      <span className="lbl" style={{ marginTop: 18 }}>Or use one you have</span>
      <div className="chips">{mains.map((c) => <button type="button" key={c.id} className="chip" style={{ boxShadow: 'none', background: 'var(--surface-2)' }} onClick={() => onUse(c.id)}>{c.name}</button>)}</div>
    </Sheet>
  );
}

const itemToDraft = (it: ParsedItem, categoryId: string, today: string): Draft => ({
  type: it.type, amountText: toInputText(it.amount), description: it.description, note: '', isSalary: it.type === 'income' && /\bsalary\b/i.test(it.description), categoryId, accountId: it.accountId,
  toAccountId: it.toAccountId ?? '', date: it.date || today, personName: it.personName ?? '', split: !!it.othersShare, othersShareText: it.othersShare ? toInputText(it.othersShare) : '',
});

/* What was typed is kept on this phone until it is saved or discarded, so leaving the screen (or the app) does not lose it. */
const DRAFT_KEY = 'sw-add-draft';
const readDraft = (): string => { try { return localStorage.getItem(DRAFT_KEY) ?? ''; } catch { return ''; } };
const writeDraft = (t: string): void => { try { if (t.trim()) localStorage.setItem(DRAFT_KEY, t); else localStorage.removeItem(DRAFT_KEY); } catch { /* the draft is a convenience */ } };

export function Add({ nav }: { nav: Nav }): ReactNode {
  const { repo, accounts, categories, peopleList, settings, derived, run, showToast, confirmFundDip } = useApp();
  const [text, setText] = useState(readDraft);
  const [leaving, setLeaving] = useState(false);
  // Manual entry is the main way to add; typing or speaking a sentence is the second. A sentence left unfinished reopens as a sentence.
  const [mode, setMode] = useState<'manual' | 'text'>(() => (readDraft().trim() ? 'text' : 'manual'));
  const defaultAccountId = settings.defaultAccountId && accounts.some((a) => a.id === settings.defaultAccountId && !a.archived) ? settings.defaultAccountId : (accounts.find((a) => !a.archived)?.id ?? '');
  const [md, setMd] = useState<Draft>(() => ({ type: 'expense', amountText: '', description: '', note: '', isSalary: false, categoryId: '', accountId: defaultAccountId, toAccountId: '', date: derived.today, personName: '', split: false, othersShareText: '' }));
  const setManual = <K extends keyof Draft>(k: K, v: Draft[K]): void => setMd((x) => ({ ...x, [k]: v }));
  const manualStarted = md.amountText.trim() !== '' || md.description.trim() !== '' || md.note.trim() !== '';
  const [fromVoice, setFromVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [creating, setCreating] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({}); // item key -> category id
  const [overrides, setOverrides] = useState<Record<string, Draft>>({}); // item key -> what the user changed it to
  const [removed, setRemoved] = useState<Record<string, true>>({}); // item key -> taken off the list
  const { busy, once } = useOnce();
  const taRef = useRef<HTMLTextAreaElement>(null);
  const canSpeak = settings.voiceEnabled && getRecognition() !== null;
  useEffect(() => { if (mode === 'text') taRef.current?.focus(); }, [mode]);

  const parseCtx = useMemo(
    () => ({ today: derived.today, accounts, categories, people: peopleList, rules: settings.rules, defaultAccountId: settings.defaultAccountId || (accounts[0]?.id ?? '') }),
    [derived.today, accounts, categories, peopleList, settings.rules, settings.defaultAccountId],
  );
  const result = useMemo(() => parseEntries(text, parseCtx), [text, parseCtx]);
  const items = result.items;
  /** An item is known by the words it came from (and which time they appear), so changes made to it stay while the rest of the sentence is edited. */
  const keysFor = (list: ParsedItem[]): string[] => {
    const seen: Record<string, number> = {};
    return list.map((it) => { seen[it.raw] = (seen[it.raw] ?? 0) + 1; return `${it.raw}#${seen[it.raw]}`; });
  };
  const keys = useMemo(() => keysFor(items), [items]);
  const keyOf = (_it: ParsedItem, i: number): string => keys[i] as string;
  const ovOf = (i: number): Draft | undefined => overrides[keys[i] as string];
  const isRemoved = (i: number): boolean => removed[keys[i] as string] === true;
  const catId = (it: ParsedItem, i: number): string => ovOf(i)?.categoryId ?? chosen[keyOf(it, i)] ?? it.categoryId ?? '';
  const defaultName = accountName(accounts, settings.defaultAccountId);
  const fundId = accounts.find((x) => x.id === settings.fundAccountId && !x.archived)?.id ?? '';
  const isFromFund = (it: ParsedItem, i: number): boolean => !!it.fromFund && (ovOf(i)?.type ?? it.type) === 'expense';
  const amountOf = (it: ParsedItem, i: number): number => { const ov = ovOf(i); return ov ? (parseRupeesInput(ov.amountText) ?? it.amount) : it.amount; };
  const activeCount = items.filter((_, i) => !isRemoved(i)).length;
  const removedCount = items.length - activeCount;
  const fundNeeded = items.reduce((sum, it, i) => sum + (!isRemoved(i) && isFromFund(it, i) ? amountOf(it, i) : 0), 0);
  const fundShort = fundNeeded > 0 && fundNeeded > derived.fund; // a fund already below zero must not block entries that take nothing from it
  const otherId = categories.find((c) => c.name === 'Other' && !c.parentId)?.id ?? '';

  /** New text for the sentence. Changes the user made to items that are still in it are kept. */
  const setTextKeeping = (t: string, voice = false): void => {
    const live = new Set(keysFor(parseEntries(t, parseCtx).items));
    const keep = <V,>(o: Record<string, V>): Record<string, V> => Object.fromEntries(Object.entries(o).filter(([k]) => live.has(k)));
    setText(t); setFromVoice(voice); writeDraft(t);
    setOverrides(keep); setChosen(keep); setRemoved(keep);
  };
  const addChip = (t: string): void => setTextKeeping(text ? `${text}, ${t}` : t);

  const save = async (): Promise<void> => {
    const inputs: EntryInput[] = [];
    const fundInputs = new Set<EntryInput>();
    const releases: EntryInput[] = [];
    for (const [i, it] of items.entries()) {
      if (isRemoved(i)) continue;
      const ov = ovOf(i);
      let input: EntryInput;
      if (ov) {
        input = { ...(await draftToInput(ov, async (n) => (await repo.findOrCreatePerson(n)).id)), source: fromVoice ? 'voice' : 'typed' };
      } else {
        const needsPerson = it.type === 'lend' || it.type === 'repayment' || it.type === 'pass_through_in';
        if (needsPerson && !it.personName) throw new AppError('Say who it is for, for example “lent Ravi 500”.');
        const personId = it.personName ? (await repo.findOrCreatePerson(it.personName)).id : undefined;
        const cat = it.type === 'expense' ? catId(it, i) || otherId : '';
        input = {
          date: it.date, type: it.type, amount: it.amount, accountId: isFromFund(it, i) && fundId ? fundId : it.accountId, description: it.description, source: fromVoice ? 'voice' : 'typed',
          ...(it.type === 'income' && /\bsalary\b/i.test(it.description) ? { isSalary: true } : {}),
          ...(it.toAccountId ? { toAccountId: it.toAccountId } : {}), ...(cat ? { categoryId: cat } : {}), ...(personId ? { personId } : {}),
          ...(it.othersShare && personId ? { othersShare: it.othersShare } : {}),
        };
        const word = it.description.split(/\s+/)[0]?.toLowerCase();
        if (it.type === 'expense' && chosen[keyOf(it, i)] && word) await repo.learnRule(word, chosen[keyOf(it, i)]!);
      }
      inputs.push(input);
      // Money taken from the Emergency fund is spending and a release from the fund, saved together.
      if (isFromFund(it, i)) {
        fundInputs.add(input);
        releases.push({ date: input.date, type: 'fund_release', amount: input.amount, description: 'Used from Emergency fund' });
      }
    }
    if (inputs.length === 0) throw new AppError('Nothing to save. Add an item, or bring back one you removed.');
    if (releases.reduce((n, r) => n + r.amount, 0) > derived.fund) throw new AppError('The Emergency fund does not hold that much.');
    const extra = await confirmFundDip(inputs.filter((i) => !fundInputs.has(i)).map((i) => ({ type: i.type, amount: i.amount, ...(i.accountId ? { accountId: i.accountId } : {}), ...(i.toAccountId ? { toAccountId: i.toAccountId } : {}) })));
    if (extra === null) return;
    const made = await repo.addEntries([...inputs, ...releases, ...extra]);
    writeDraft('');
    nav.replace('/');
    showToast(`Saved ${made.length} ${made.length === 1 ? 'entry' : 'entries'}`, async () => { await repo.purge(made.map((m) => m.id)); });
  };

  /** Save the form as one entry, asking first if it would take money out of the Emergency fund's account. */
  const saveManual = async (): Promise<void> => {
    const input = await draftToInput(md, async (n) => (await repo.findOrCreatePerson(n)).id);
    const extra = await confirmFundDip([{ type: input.type, amount: input.amount, ...(input.accountId ? { accountId: input.accountId } : {}), ...(input.toAccountId ? { toAccountId: input.toAccountId } : {}) }]);
    if (extra === null) return;
    const made = await repo.addEntries([{ ...input, source: 'typed' }, ...extra]);
    nav.replace('/');
    showToast(`Saved ${made.length === 1 ? '1 entry' : `${made.length} entries`}`, async () => { await repo.purge(made.map((m) => m.id)); });
  };

  const chipsFor = ['Tea ₹20:20 for tea', 'Petrol ₹100:100 for petrol', 'Recharge ₹399:399 recharge', 'Auto ₹60:60 auto'].map((s) => s.split(':') as [string, string]);
  const editingItem = editing !== null ? items[editing] : undefined;
  const creatingItem = creating !== null ? items[creating] : undefined;

  return (
    <>
      <main className="content">
        <div className="scr fade-in">
          <div className="topbar"><h1 className="t-screen">Add</h1><button type="button" className="link muted" onClick={() => ((mode === 'text' ? text.trim() : manualStarted) ? setLeaving(true) : nav.back('/'))}>Cancel</button></div>
          <div className="seg" role="group" aria-label="How to add" style={{ marginBottom: 14 }}>
            <button type="button" className={mode === 'manual' ? 'on' : ''} aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}>Manual entry</button>
            <button type="button" className={mode === 'text' ? 'on' : ''} aria-pressed={mode === 'text'} onClick={() => setMode('text')}>Type or speak</button>
          </div>
          {mode === 'manual' && <EntryFields d={md} set={setManual} />}
          {mode === 'text' && <>
          <label><span className="sr-only">What did you spend or receive?</span>
            <textarea ref={taRef} className="entrybox" rows={3} maxLength={1000} value={text} placeholder="Type or speak, for example: 20 rs for tea, 100 for petrol" onChange={(e) => setTextKeeping(e.target.value)} /></label>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
            <span style={{ display: 'flex', gap: 8 }}>
              {canSpeak && <button type="button" className="btn quiet small" onClick={() => setListening(true)}>{Icon.mic}Speak</button>}
              <button type="button" className="btn quiet small" onClick={() => setCalculating(true)}>{Icon.calc}Calculator</button>
            </span>
            <span className="sec-text">Paid from {defaultName || 'your account'}, today</span>
          </div>
          <div className="chips scroll" style={{ marginTop: 12 }}>{chipsFor.map(([label, t]) => <button type="button" key={label} className="chip" onClick={() => addChip(t)}>{label}</button>)}</div>

          {items.length === 0 ? (
            <div className="muted" style={{ marginTop: 24 }}>{text.trim() ? 'I couldn’t find an amount. Add one, like “tea 20”.' : 'Type or speak what you spent. Several items at once work too. You can say who pays part, for example “200 for dinner where Ravi paid 70”, or add up amounts like “50 plus 70 for tea”.'}</div>
          ) : (
            <div className="sect"><div className="sect-h"><h2 className="t-title">{activeCount} {activeCount === 1 ? 'entry' : 'entries'} found</h2>{activeCount > 0 && <span className="cap">Tap one to change it</span>}</div>
              <div>
                {items.map((it, i) => {
                  if (isRemoved(i)) return null;
                  const ov = ovOf(i);
                  const cid = catId(it, i);
                  const kind = ov?.type ?? it.type;
                  const amountPaise = amountOf(it, i);
                  const share = ov ? (ov.split ? (parseRupeesInput(ov.othersShareText, { allowZero: true }) ?? 0) : 0) : (it.othersShare ?? 0);
                  const who = ov ? ov.personName : it.personName;
                  const cat = categories.find((c) => c.id === cid);
                  const look = kind === 'expense' ? (cid ? categoryLook(cat, categories) : { hue: 'indigo' as const, icon: Icon.coins }) : kindLook(kind);
                  const title = ov?.description ?? it.description;
                  return (
                    <div className="card parsed" key={i}>
                      <button type="button" className="parsed-main" onClick={() => setEditing(i)} aria-label={`Edit ${title}`}>
                        <Coin look={look} />
                        <span className="body">
                          <span className="title" style={{ display: 'block' }}>{title}</span>
                          <span className="meta" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                            <span className="tag">{accountName(accounts, ov?.accountId ?? (isFromFund(it, i) && fundId ? fundId : it.accountId))}</span>
                            {isFromFund(it, i) && <span className="tag cat">From Emergency fund</span>}
                            {kind === 'expense' && share > 0 && who && <><span className="tag cat">{who}’s share {formatRupees(share)}</span><span className="tag">Your part {formatRupees(Math.max(0, amountPaise - share))}</span></>}
                            <span className="tag">{shortDate(ov?.date ?? it.date)}</span>
                            {kind !== 'expense' && <span className="tag cat">{TYPE_LABEL[kind]}</span>}
                            {kind === 'expense' && cid && <span className="tag cat">{categoryLabel(categories, cid)}</span>}
                            {ov && <span className="tag">Edited</span>}
                          </span>
                        </span>
                        <span className={`amt ${kind === 'expense' ? 'neg' : kind === 'income' || kind === 'reward' || kind === 'family_support' || kind === 'seettu_instalment' ? 'pos' : 'mut'}`}>{kind === 'expense' ? formatRupees(-amountPaise) : formatRupees(amountPaise)}</span>
                        <span className="pencil" aria-hidden="true">{Icon.edit}</span>
                      </button>
                      {kind === 'expense' && !cid && <button type="button" className="tag new parsed-new" onClick={() => setCreating(i)}>New category</button>}
                    </div>
                  );
                })}
              </div>
              {removedCount > 0 && <div className="cap" style={{ marginTop: 10 }}>{removedCount} removed. <button type="button" className="link" style={{ display: 'inline-flex', minHeight: 'auto', margin: 0, padding: 0 }} onClick={() => setRemoved({})}>Bring back</button></div>}
              {fundShort && <div className="errbox" role="alert">{derived.fund === 0 ? 'Your Emergency fund is empty, so this cannot come out of it.' : <>Your Emergency fund holds <b>{formatRupees(derived.fund)}</b>, which is less than the <b>{formatRupees(fundNeeded)}</b> taken from it.</>}</div>}
              {result.ignored.length > 0 && <div className="cap" style={{ marginTop: 10 }}>Skipped, no amount: {result.ignored.join(', ')}</div>}
            </div>
          )}
          </>}
        </div>
      </main>
      <div className="savebar">
        {mode === 'manual'
          ? <button type="button" className="btn primary block" disabled={busy || parseRupeesInput(md.amountText) === null} onClick={() => once(() => run(saveManual))}>Save</button>
          : <button type="button" className="btn primary block" disabled={activeCount === 0 || busy || fundShort} onClick={() => once(() => run(save))}>
            {activeCount ? `Save ${activeCount} ${activeCount === 1 ? 'entry' : 'entries'}` : 'Save'}
          </button>}
      </div>

      {leaving && (
        <Sheet title="Leave without saving?" onClose={() => setLeaving(false)}>
          <div className="sec-text" style={{ marginTop: 6 }}>What you typed has not been saved as entries.</div>
          <button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={() => setLeaving(false)}>Keep editing</button>
          <button type="button" className="btn danger block" style={{ marginTop: 10 }} onClick={() => { writeDraft(''); nav.back('/'); }}>Discard</button>
        </Sheet>
      )}
      {calculating && <CalcSheet onClose={() => setCalculating(false)} onUse={(t) => { setTextKeeping(text.trim() ? `${text.trim()} ${t}` : t); setCalculating(false); taRef.current?.focus(); }} />}
      {listening && <ListeningSheet pick={(g) => bestHeard(g, parseCtx)} onClose={() => setListening(false)} onDone={(t) => { setTextKeeping(text ? `${text}, ${t}` : t, true); setListening(false); }} />}
      {creatingItem && creating !== null && (
        <NewCategorySheet name={creatingItem.newCategoryName ?? creatingItem.description} categories={categories} onClose={() => setCreating(null)}
          onUse={(id) => { setChosen((c) => ({ ...c, [keyOf(creatingItem, creating)]: id })); setCreating(null); }}
          onCreate={(name, parentId) => void run(async () => { const c = await repo.createCategory(name, parentId); setChosen((x) => ({ ...x, [keyOf(creatingItem, creating)]: c.id })); setCreating(null); })} />
      )}
      {editingItem && editing !== null && (
        <EditSheet title="Edit this entry" initial={ovOf(editing) ?? itemToDraft(editingItem, catId(editingItem, editing), derived.today)} onClose={() => setEditing(null)}
          onSave={async (d) => { await draftToInput(d, async (n) => (await repo.findOrCreatePerson(n)).id).then(() => undefined); setOverrides((o) => ({ ...o, [keyOf(editingItem, editing)]: d })); setEditing(null); }}
          deleteLabel="Remove from this list" onDelete={async () => { setRemoved((r) => ({ ...r, [keyOf(editingItem, editing)]: true })); setEditing(null); }} />
      )}
    </>
  );
}
