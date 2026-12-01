import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { categoryPath } from '../domain/categories';
import type { Account, Category, Entry, EntryType } from '../domain/model';
import { formatRupees } from './format';
import { useApp } from './app-context';
import { Icon } from './icons';
import { Coin, entryLook } from './look';
import { canAnimate } from './motion';
import { tabIndexOf } from './swipe';
import type { Nav } from './router';

export const TYPE_LABEL: Record<EntryType, string> = {
  expense: 'Expense', income: 'Income', family_support: 'Family support', reward: 'Reward', transfer: 'Transfer',
  lend: 'Lent', repayment: 'Repayment', pass_through_in: 'Money held for someone', seettu_instalment: 'Seettu instalment',
  seettu_payout: 'Seettu payout', set_aside: 'Set aside', fund_release: 'Taken from the fund',
};

/** Red for spending, green for income and savings, plain for transfers and people (decision 23). */
export function amountView(e: Entry): { cls: string; text: string } {
  switch (e.type) {
    case 'expense': return { cls: 'neg', text: formatRupees(-e.amount) };
    case 'income': case 'family_support': case 'reward': return { cls: 'pos', text: formatRupees(e.amount, { sign: true }) };
    case 'seettu_instalment': case 'set_aside': return { cls: 'pos', text: formatRupees(e.amount) };
    default: return { cls: 'mut', text: formatRupees(e.amount) };
  }
}

export function accountName(accounts: Account[], id?: string): string {
  return accounts.find((a) => a.id === id)?.name ?? '';
}

export function categoryLabel(categories: Category[], id?: string): string {
  const c = categories.find((x) => x.id === id);
  return c ? categoryPath(c, categories) : '';
}

export function entrySubtitle(e: Entry, accounts: Account[], categories: Category[]): string {
  const where = e.type === 'transfer' ? '' : accountName(accounts, e.accountId);
  const what = categoryLabel(categories, e.categoryId) || (e.type === 'expense' ? 'No category' : TYPE_LABEL[e.type]);
  return [where, e.type === 'transfer' ? 'Transfer' : what].filter(Boolean).join(', ');
}

/* ---------- layout ---------- */

export function Back({ nav, label = 'Back', to }: { nav: Nav; label?: string; to?: string }): ReactNode {
  return <button type="button" className="back" onClick={() => nav.back(to)}><span className="chev">{Icon.back}</span>{label.replace(/^‹\s*/, '')}</button>;
}

let lastRoute = '';
const depthOf = (hash: string): number => Math.max(1, hash.replace(/^#/, '').split('/').filter(Boolean).length);

/** How a screen arrives: a screen opened from another slides in from the right, going back slides in from the left, and moving between the main screens slides the way the bottom bar is ordered. */
export function Screen({ children, hero }: { children: ReactNode; hero?: boolean }): ReactNode {
  const [route] = useState(() => window.location.hash);
  const [how] = useState(() => {
    const now = depthOf(route), before = lastRoute ? depthOf(lastRoute) : now;
    const a = tabIndexOf(lastRoute), b = tabIndexOf(route);
    if (lastRoute && a >= 0 && b >= 0 && a !== b) return b > a ? 'push' : 'pop'; // tab to tab: toward the new tab's side
    return lastRoute && now > before ? 'push' : lastRoute && now < before ? 'pop' : 'fade-in';
  });
  useEffect(() => { lastRoute = route; }, [route]);
  return <main className="content"><div className={`scr ${how}${hero ? ' hero' : ''}`}>{children}</div></main>;
}

const TABS: { path: string; label: string; icon: ReactNode }[] = [
  { path: '/', label: 'Home', icon: Icon.home },
  { path: '/entries', label: 'Entries', icon: Icon.entries },
  { path: '/people', label: 'People', icon: Icon.people },
  { path: '/insights', label: 'Insights', icon: Icon.insights },
];

/** An amount with its rupee sign set lighter, as in the large figures. */
export function Rupees({ text }: { text: string }): ReactNode {
  const i = text.indexOf('₹');
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<span className="cur">₹</span>{text.slice(i + 1)}</>;
}

/* The bottom bar is drawn once, by NavHost, so its open tab can glide between tabs instead of being redrawn on every screen. */
let openTab: string | null = null;
const navListeners = new Set<() => void>();
const setOpenTab = (v: string | null): void => { openTab = v; navListeners.forEach((l) => l()); };

/** A screen says which tab it belongs to. It draws nothing itself. */
export function BottomNav({ selected }: { selected: string }): ReactNode {
  useLayoutEffect(() => { setOpenTab(selected); return () => setOpenTab(null); }, [selected]);
  return null;
}

/** A screen that has no bottom bar (first-run setup) says so, because its address is the same as Home's. */
export function NoBottomNav(): ReactNode {
  useLayoutEffect(() => { setOpenTab(''); return () => setOpenTab(null); }, []);
  return null;
}

export function NavHost(): ReactNode {
  const registered = useSyncExternalStore((cb) => { navListeners.add(cb); return () => { navListeners.delete(cb); }; }, () => openTab, () => null);
  // Until a screen has said which tab it is, the address tells: the bar is never drawn hidden on a tab screen.
  const here = window.location.hash.replace(/^#/, '') || '/';
  const selected = registered === '' ? null : (registered ?? TABS.find((t) => t.path === here)?.path ?? null);
  const tab = (t: (typeof TABS)[number]): ReactNode => (
    <a key={t.path} href={`#${t.path}`} className={selected === t.path ? 'on' : ''} aria-current={selected === t.path ? 'page' : undefined}>
      <span className="ico">{t.icon}</span><span className="lab">{t.label}</span>
    </a>
  );
  return (
    <nav className={`bnav${selected === null ? ' away' : ''}`} aria-label="Main" aria-hidden={selected === null ? true : undefined}>
      {tab(TABS[0]!)}{tab(TABS[1]!)}
      <a href="#/add" aria-label="Add entry"><span className="add">{Icon.plus}</span></a>
      {tab(TABS[2]!)}{tab(TABS[3]!)}
    </nav>
  );
}

export function Sheet({ title, onClose, children, over }: { title: string; onClose: () => void; children: ReactNode; over?: boolean }): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const [closing, setClosing] = useState(false);
  useEffect(() => { closeRef.current = onClose; });
  /** Closing by hand slides the sheet away first; closing because something was saved is immediate. */
  const close = (): void => {
    if (!canAnimate()) { closeRef.current(); return; }
    setClosing(true);
    window.setTimeout(() => closeRef.current(), 240);
  };
  useEffect(() => {
    // Runs once when the sheet opens. (It must not re-run on every keystroke, or the cursor jumps back to the first field.)
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button.primary')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const cls = `${over ? ' over' : ''}${closing ? ' closing' : ''}`;
  // Drawn directly inside the app frame, so it covers the screen however deep in a scrolling page it was opened from.
  const [host] = useState(() => document.querySelector('.app') ?? document.body);
  return createPortal(
    <>
      <div className={`scrim${cls}`} onClick={close} />
      <div className={`sheet${cls}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="grip" />
        <div className="sheet-h">
          <span className="t-title">{title}</span>
          <button type="button" className="ibtn" aria-label="Close" onClick={close}>{Icon.close}</button>
        </div>
        {children}
      </div>
    </>,
    host,
  );
}

export function ToastView(): ReactNode {
  const { toast, dismissToast, run } = useApp();
  if (!toast) return null;
  return (
    <div className="toastwrap" role="status" aria-live="polite">
      <div className={`toast${toast.error ? ' error' : ''}`}>
        <span>{toast.message}</span>
        {toast.undo && <button type="button" onClick={() => { const u = toast.undo!; dismissToast(); void run(u); }}><b>Undo</b></button>}
      </div>
    </div>
  );
}

/* ---------- form pieces ---------- */

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }): ReactNode {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle${on ? '' : ' off'}`} onClick={() => onChange(!on)} />;
}

export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string | null }): ReactNode {
  return (
    <label style={{ display: 'block' }}>
      <span className="lbl">{label}</span>
      {children}
      {error && <div className="msg-err" role="alert">{error}</div>}
    </label>
  );
}

export function Select({ value, onChange, children, label }: { value: string; onChange: (v: string) => void; children: ReactNode; label?: string }): ReactNode {
  return (
    <div className="fxwrap">
      <select className="fx" value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </div>
  );
}

export function AccountOptions({ accounts }: { accounts: Account[] }): ReactNode {
  return <>{accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</>;
}

export function CategoryOptions({ categories }: { categories: Category[] }): ReactNode {
  const mains = categories.filter((c) => !c.parentId && !c.archived);
  return (
    <>
      {mains.map((m) => (
        <optgroup key={m.id} label={m.name}>
          <option value={m.id}>{m.name}</option>
          {categories.filter((c) => c.parentId === m.id && !c.archived).map((c) => <option key={c.id} value={c.id}>{m.name} › {c.name}</option>)}
        </optgroup>
      ))}
    </>
  );
}

export function Empty({ title, hint, action }: { title: string; hint: string; action?: ReactNode }): ReactNode {
  return <div className="empty"><span className="coin lg c-indigo" aria-hidden="true">{Icon.coins}</span><div className="t-title">{title}</div><div className="sec-text">{hint}</div>{action}</div>;
}

export function Amt({ paise, kind }: { paise: number; kind?: 'neg' | 'pos' | 'mut' }): ReactNode {
  return <span className={`amt${kind ? ` ${kind}` : ''}`}>{formatRupees(paise)}</span>;
}

export function TapRow({ onClick, children }: { onClick: () => void; children: ReactNode }): ReactNode {
  return (
    <div className="row tap" role="button" tabIndex={0} onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}>
      {children}
    </div>
  );
}

/** One entry as a row: a coin for its category or kind, the title, small tags for account and category, and the amount. */
export function TxnRow({ e, accounts, categories, onClick }: { e: Entry; accounts: Account[]; categories: Category[]; onClick?: () => void }): ReactNode {
  const v = amountView(e);
  const acct = e.type === 'transfer' ? `${accountName(accounts, e.accountId)} to ${accountName(accounts, e.toAccountId)}` : accountName(accounts, e.accountId);
  const title = e.description || TYPE_LABEL[e.type];
  // The category tag for spending; for other kinds, the type tag only when the title does not already say it.
  const kindWord = TYPE_LABEL[e.type].toLowerCase().split(' ')[0] ?? '';
  const kind = e.type === 'expense' ? '' : title.toLowerCase().includes(kindWord) ? '' : TYPE_LABEL[e.type];
  const meta = [kind, acct, e.type === 'expense' ? categoryLabel(categories, e.categoryId) : ''].filter(Boolean).join(' · ');
  const inner = (
    <>
      <Coin look={entryLook(e, categories)} />
      <span className="body">
        <span className="title" style={{ display: 'block' }}>{title}</span>
        <span className="meta">{meta}{e.note && <span className="hasnote" role="img" aria-label="Has a note">{Icon.note}</span>}</span>
      </span>
      <span className={`amt ${v.cls}`}>{v.text}</span>
    </>
  );
  return onClick ? <button type="button" className="txn" onClick={onClick}>{inner}</button> : <div className="txn">{inner}</div>;
}
