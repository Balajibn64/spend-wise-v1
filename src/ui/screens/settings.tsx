import { useRef, useState, type ReactNode } from 'react';
import { categoryPath } from '../../domain/categories';
import { daysBetween } from '../../domain/dates';
import { formatRupees } from '../format';
import { backupFileName, createBackup, entriesToCsv, parseBackup, restoreBackup, type BackupFile } from '../../data/backup';
import { clearLogs, getLogs } from '../../data/logger';
import type { AppSettings } from '../../data/settings';
import { backupIsStale, computeAlerts } from '../alerts';
import { useApp } from '../app-context';
import { AccountOptions, Back, BottomNav, Empty, Field, Screen, Select, Sheet, Toggle, TapRow } from '../components';
import { Icon } from '../icons';
import { Coin, categoryLook } from '../look';
import type { Nav } from '../router';

export const APP_VERSION = '0.1.0';

export function Alerts({ nav }: { nav: Nav }): ReactNode {
  const app = useApp();
  const items = computeAlerts(app);
  const stale = backupIsStale(app.settings.lastBackupAt, app.entries.length > 0);
  const icon = (id: string): ReactNode => id === 'low' ? Icon.warning : id.startsWith('due') ? Icon.clock : id.startsWith('owed') ? Icon.hand : Icon.edit;
  return (
    <Screen>
      <Back nav={nav} label="Home" to="/" />
      <h1 className="t-screen">Alerts</h1>
      {items.length === 0 ? <Empty title="You’re all caught up" hint="Payments due soon, money owed to you, and a low safe-to-spend show up here." /> : (
        <div className="group" style={{ marginTop: 14 }}>{items.map((a) => (
          <TapRow key={a.id} onClick={() => nav.go(a.to)}><span className="lead"><span className="lead-ico" style={a.id === 'low' ? { background: 'var(--negative-bg)', color: 'var(--negative)' } : undefined}>{icon(a.id)}</span><span><b className="w7">{a.title}</b><span className="sub">{a.sub}</span></span></span><span className="chev">{Icon.next}</span></TapRow>
        ))}</div>
      )}
      {stale && <div className="banner" style={{ marginTop: 16 }}><span>{app.settings.lastBackupAt ? 'Last backup was over a week ago.' : 'You have not backed up yet.'}</span><button type="button" onClick={() => nav.go('/settings/backup')}><b>Back up now</b></button></div>}
      <div className="cap" style={{ marginTop: 16 }}>These alerts show while the app is open. Alerts when the app is closed need the Android app version.</div>
    </Screen>
  );
}

export function Settings({ nav }: { nav: Nav }): ReactNode {
  const rows: [string, string, ReactNode][] = [
    ['Voice and input', '/settings/voice', Icon.mic], ['Categories', '/settings/categories', Icon.coins], ['Reminders', '/settings/reminders', Icon.bell],
    ['Appearance', '/settings/appearance', Icon.palette], ['Backup and restore', '/settings/backup', Icon.download], ['Import data', '/import', Icon.sheet], ['About and your data', '/settings/about', Icon.info],
  ];
  return (
    <>
      <Screen>
        <Back nav={nav} label="Home" to="/" />
        <h1 className="t-screen">Settings</h1>
        <div className="group" style={{ marginTop: 14 }}>
          {rows.map(([name, to, icon]) => <TapRow key={to} onClick={() => nav.go(to)}><span className="lead"><span className="lead-ico">{icon}</span>{name}</span><span className="chev">{Icon.next}</span></TapRow>)}
          <div className="row muted"><span className="lead"><span className="lead-ico" style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}>{Icon.shield}</span><span>PIN lock<span className="sub">Coming later</span></span></span></div>
        </div>
      </Screen>
      <BottomNav selected="/" />
    </>
  );
}

export function SettingsPage({ nav, page }: { nav: Nav; page: string }): ReactNode {
  switch (page) {
    case 'voice': return <VoiceSettings nav={nav} />;
    case 'categories': return <CategorySettings nav={nav} />;
    case 'reminders': return <ReminderSettings nav={nav} />;
    case 'appearance': return <Appearance nav={nav} />;
    case 'backup': return <Backup nav={nav} />;
    case 'about': return <About nav={nav} />;
    default: return <Settings nav={nav} />;
  }
}

const save = (app: ReturnType<typeof useApp>, patch: Partial<AppSettings>): void => { void app.run(() => app.repo.saveSettings(patch)); };

function VoiceSettings({ nav }: { nav: Nav }): ReactNode {
  const app = useApp();
  const { settings, accounts } = app;
  return (
    <Screen>
      <Back nav={nav} label="‹ Settings" to="/settings" /><div className="title-lg">Voice and input</div>
      <div className="rows" style={{ marginTop: 10 }}><div className="row"><span>Voice entry</span><Toggle on={settings.voiceEnabled} onChange={(v) => save(app, { voiceEnabled: v })} label="Voice entry" /></div></div>
      <div className="sec-text" style={{ marginTop: 4 }}>Chrome turns your speech into text and sends the audio to Google. Nothing else leaves your phone.</div>
      <Field label="Paid from, by default"><Select value={settings.defaultAccountId} onChange={(v) => save(app, { defaultAccountId: v })}><AccountOptions accounts={accounts} /></Select></Field>
      <Field label="Speech language"><div className="fx">English (India)</div></Field>
    </Screen>
  );
}

function ReminderSettings({ nav }: { nav: Nav }): ReactNode {
  const app = useApp();
  const r = app.settings.reminders;
  const row = (key: keyof typeof r, name: string, sub: string): ReactNode => (
    <div className="row"><div>{name}<span className="sub">{sub}</span></div><Toggle on={r[key]} onChange={(v) => save(app, { reminders: { ...r, [key]: v } })} label={name} /></div>
  );
  return (
    <Screen>
      <Back nav={nav} label="‹ Settings" to="/settings" /><div className="title-lg">Reminders</div>
      <div className="rows" style={{ marginTop: 10 }}>
        {row('due', 'Payment due soon', '3 days before')}
        {row('owed', 'Money owed to me', 'After 14 days, or on the date you set')}
        {row('nothingLogged', 'Nothing logged today', 'After 9:00 pm')}
        {row('lowSafe', 'Safe to spend is low', `Below ${formatRupees(app.settings.lowSafeThreshold)}`)}
      </div>
      <div className="banner" style={{ display: 'block', marginTop: 16 }}>These alerts show inside the app. Alerts on your phone while the app is closed need the Android app version.</div>
    </Screen>
  );
}

function Appearance({ nav }: { nav: Nav }): ReactNode {
  const app = useApp();
  const { settings, derived } = app;
  const seg = <T extends string | number>(value: T, options: [T, string][], onPick: (v: T) => void): ReactNode => (
    <div className="seg" role="radiogroup">{options.map(([k, l]) => <button type="button" key={String(k)} role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onPick(k)}>{l}</button>)}</div>
  );
  return (
    <Screen>
      <Back nav={nav} label="‹ Settings" to="/settings" /><div className="title-lg">Appearance</div>
      <span className="lbl" style={{ marginTop: 18 }}>Theme</span>
      {seg(settings.theme, [['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as phone']], (v) => save(app, { theme: v }))}
      <span className="lbl" style={{ marginTop: 20 }}>Text size</span>
      {seg(settings.textScale, [[1, '100%'], [1.15, '115%'], [1.3, '130%']], (v) => save(app, { textScale: v }))}
      <div className="banner" style={{ display: 'block', marginTop: 16 }}><div className="display" style={{ fontSize: '1.5rem' }}>{formatRupees(derived.safe.total)}</div><div className="cap" style={{ marginTop: 4 }}>Safe to spend, shown at this size.</div></div>
    </Screen>
  );
}

function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Backup({ nav }: { nav: Nav }): ReactNode {
  const app = useApp();
  const { repo, settings, run, showToast, entries, accounts, categories, peopleList } = app;
  const [pending, setPending] = useState<BackupFile | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const last = settings.lastBackupAt ? new Date(settings.lastBackupAt) : null;
  const ago = settings.lastBackupAt ? daysBetween(settings.lastBackupAt.slice(0, 10), app.derived.today) : null;
  return (
    <Screen>
      <Back nav={nav} label="‹ Settings" to="/settings" /><div className="title-lg">Backup and restore</div>
      <div className="banner" style={{ display: 'block', marginTop: 14 }}>{last ? `Last backup: ${last.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}${ago ? `, ${ago} day${ago === 1 ? '' : 's'} ago` : ', today'}.` : 'You have not backed up yet.'}</div>
      <button type="button" className="btn primary block" style={{ marginTop: 14 }} onClick={() => void run(async () => {
        download(backupFileName(), JSON.stringify(await createBackup(repo)), 'application/json');
        await repo.saveSettings({ lastBackupAt: new Date().toISOString() }); showToast('Backup saved to your downloads');
      })}>Back up now</button>
      <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => download('spend-wise-entries.csv', `\uFEFF${entriesToCsv(entries, accounts, categories, peopleList)}`, 'text/csv')}>Export for a spreadsheet (CSV)</button>
      <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => fileRef.current?.click()}>Restore from a backup file</button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => {
        const f = e.target.files?.[0]; e.target.value = '';
        if (f) void run(async () => { if (f.size > 50 * 1024 * 1024) throw new Error('large'); setPending(parseBackup(await f.text())); });
      }} />
      <div className="rows" style={{ marginTop: 14 }}><div className="row"><span>Remind me every week</span><Toggle on={settings.weeklyBackup} onChange={(v) => save(app, { weeklyBackup: v })} label="Remind me every week" /></div></div>
      <div className="cap" style={{ marginTop: 8 }}>Your data lives only on this phone, so back it up regularly.</div>
      {pending && (
        <Sheet title="Restore this backup?" onClose={() => setPending(null)}>
          <div className="sec-text" style={{ marginTop: 6 }}>This replaces everything on this phone with {pending.data.entries.length} entries and {pending.data.accounts.length} accounts from the backup{pending.exportedAt ? `, saved on ${new Date(pending.exportedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}. A copy of what is on this phone now is saved to your downloads first, so you can go back to it.</div>
          <button type="button" className="btn danger block" style={{ marginTop: 16 }} onClick={() => void run(async () => { download(backupFileName(new Date(), 'before-restore'), JSON.stringify(await createBackup(repo)), 'application/json'); await restoreBackup(repo, pending); setPending(null); showToast('Backup restored. A copy of your earlier data was saved to your downloads'); nav.go('/'); })}>Replace my data</button>
          <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => setPending(null)}>Cancel</button>
        </Sheet>
      )}
    </Screen>
  );
}

function About({ nav }: { nav: Nav }): ReactNode {
  const { repo, run, imports, entries } = useApp();
  const [erase, setErase] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [logs, setLogs] = useState(getLogs());
  return (
    <Screen>
      <Back nav={nav} label="‹ Settings" to="/settings" /><div className="title-lg">About and your data</div>
      <div className="rows" style={{ marginTop: 10 }}>
        <div className="row"><span>Version</span><span className="amt">{APP_VERSION}</span></div>
        <div className="row"><span>Entries on this phone</span><span className="amt">{entries.filter((e) => !e.deletedAt).length}</span></div>
        <div className="row"><span>Imports</span><span className="amt">{imports.filter((i) => !i.undoneAt).length}</span></div>
      </div>
      <div className="sec-text" style={{ marginTop: 12 }}>Your data is stored only on this phone, in the browser. Nothing is sent to a server. Only the voice feature sends audio to Google while you speak.</div>
      <button type="button" className="btn secondary block" style={{ marginTop: 14 }} onClick={() => void navigator.storage?.persist?.().then(setPersisted)}>Ask the browser to keep my data</button>
      {persisted !== null && <div className="cap" style={{ marginTop: 6 }}>{persisted ? 'The browser will keep your data.' : 'The browser did not agree. Back up regularly.'}</div>}
      <div className="daylabel" style={{ marginTop: 22 }}>Diagnostics</div>
      <div className="cap">Technical messages kept on this phone only. They never contain your amounts or names.</div>
      <div className="rows">{logs.slice(-8).reverse().map((l, i) => <div className="row" key={i} style={{ minHeight: 36 }}><span className="sub">{l.time.slice(11, 19)} {l.level} {l.scope}: {l.message}</span></div>)}</div>
      {logs.length > 0 && <button type="button" className="link" onClick={() => { clearLogs(); setLogs([]); }}>Clear messages</button>}
      <button type="button" className="btn danger block" style={{ marginTop: 22 }} onClick={() => setErase(true)}>Erase all my data</button>
      {erase && (
        <Sheet title="Erase everything?" onClose={() => setErase(false)}>
          <div className="sec-text" style={{ marginTop: 6 }}>This deletes all accounts, entries and settings from this phone. It cannot be undone. Back up first if you may want it back.</div>
          <button type="button" className="btn danger block" style={{ marginTop: 16 }} onClick={() => void run(async () => { await repo.eraseAll(); setErase(false); window.location.hash = '/'; })}>Erase everything</button>
          <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => setErase(false)}>Cancel</button>
        </Sheet>
      )}
    </Screen>
  );
}

function CategorySettings({ nav }: { nav: Nav }): ReactNode {
  const { categories, entries, repo, run, showToast } = useApp();
  const [target, setTarget] = useState<{ id: string; name: string } | 'new' | null>(null);
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [mergeInto, setMergeInto] = useState('');
  const mains = categories.filter((c) => !c.parentId && !c.archived);
  const count = (id: string): number => entries.filter((e) => !e.deletedAt && e.categoryId === id).length;
  const total = (id: string): number => count(id) + categories.filter((c) => c.parentId === id).reduce((s, c) => s + count(c.id), 0);
  const open = (t: typeof target, n = ''): void => { setTarget(t); setName(n); setParent(''); setMergeInto(''); };
  const sel = target && target !== 'new' ? target : null;
  return (
    <Screen>
      <div className="topbar"><Back nav={nav} label="‹ Settings" to="/settings" /><button type="button" className="link" onClick={() => open('new')}>Add</button></div>
      <h1 className="title-lg">Categories</h1>
      <div className="rows" style={{ marginTop: 10 }}>
        {mains.map((m) => (
          <div key={m.id}>
            <div className="row"><span className="lead"><Coin look={categoryLook(m, categories)} /><span><b className="w6">{m.name}</b><span className="sub">{total(m.id)} {total(m.id) === 1 ? 'entry' : 'entries'} in total</span></span></span><button type="button" aria-label={`Options for ${m.name}`} className="muted rowmore" onClick={() => open({ id: m.id, name: m.name }, m.name)}>{Icon.more}</button></div>
            {categories.filter((c) => c.parentId === m.id && !c.archived).map((c) => (
              <div className="row indent" key={c.id}><span className="lead"><Coin look={categoryLook(c, categories)} /><span>{c.name}<span className="sub">{count(c.id)} {count(c.id) === 1 ? 'entry' : 'entries'}</span></span></span><button type="button" aria-label={`Options for ${c.name}`} className="muted rowmore" onClick={() => open({ id: c.id, name: c.name }, c.name)}>{Icon.more}</button></div>
            ))}
          </div>
        ))}
      </div>
      {target === 'new' && (
        <Sheet title="Add category" onClose={() => setTarget(null)}>
          <Field label="Name"><input className="fx" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Put it under"><Select value={parent} onChange={setParent}><option value="">Nothing, a main category</option>{mains.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <button type="button" className="btn primary block" style={{ marginTop: 16 }} disabled={!name.trim()} onClick={() => void run(async () => { await repo.createCategory(name, parent || undefined); setTarget(null); showToast('Category added'); })}>Save</button>
        </Sheet>
      )}
      {sel && (
        <Sheet title={sel.name} onClose={() => setTarget(null)}>
          <Field label="Rename"><input className="fx" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <button type="button" className="btn primary block" style={{ marginTop: 12 }} disabled={!name.trim() || name === sel.name} onClick={() => void run(async () => { await repo.renameCategory(sel.id, name); setTarget(null); showToast('Renamed'); })}>Save name</button>
          <Field label="Merge into another category"><Select value={mergeInto} onChange={setMergeInto}><option value="">Choose</option>{categories.filter((c) => c.id !== sel.id && !c.archived && c.parentId !== sel.id).map((c) => <option key={c.id} value={c.id}>{categoryPath(c, categories)}</option>)}</Select></Field>
          <button type="button" className="btn secondary block" style={{ marginTop: 12 }} disabled={!mergeInto} onClick={() => void run(async () => { await repo.mergeCategory(sel.id, mergeInto); setTarget(null); showToast('Merged'); })}>Merge</button>
          <button type="button" className="btn danger block" style={{ marginTop: 10 }} disabled={categories.some((c) => c.parentId === sel.id && !c.archived) || total(sel.id) > 0} onClick={() => void run(async () => { await repo.db.categories.update(sel.id, { archived: true }); setTarget(null); showToast('Category removed'); })}>Remove</button>
          {(total(sel.id) > 0 || categories.some((c) => c.parentId === sel.id && !c.archived)) && <div className="cap" style={{ marginTop: 6 }}>To remove a category that has entries or subcategories, merge it into another first.</div>}
        </Sheet>
      )}
    </Screen>
  );
}
