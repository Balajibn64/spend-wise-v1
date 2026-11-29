import { useId, useRef, useState, type ReactNode } from 'react';
import type { Category } from '../domain/model';
import { Coin, categoryLook, type Look } from './look';
import { Icon } from './icons';
import { Select } from './components';

interface Choice { id: string; label: string; hint: string; category: Category; look: Look }

/**
 * A box you type in that suggests as you go, and offers to add what was typed when nothing matches it.
 * `renderAdd` draws what happens after "Add …" is tapped; call `done` with the new id to select it.
 */
function TypeAhead({ label, placeholder, shown, choices, noneLabel, hasChoice, onPick, addLabel, renderAdd }: {
  label: string; placeholder: string; shown: string; choices: Choice[]; noneLabel: string; hasChoice: boolean;
  onPick: (id: string) => void; addLabel: (typed: string) => string; renderAdd: (typed: string, done: (id: string) => void) => ReactNode;
}): ReactNode {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const keep = (e: { preventDefault: () => void }): void => e.preventDefault(); // pressing a choice must not take focus from the box
  const typed = q.trim();
  const needle = typed.toLowerCase();
  // Names that start with the text come first, then names with a word that starts with it, then names that contain it anywhere.
  const rank = (c: Choice): number => {
    const name = c.category.name.toLowerCase();
    return name.startsWith(needle) ? 0 : name.split(/[\s&]+/).some((w) => w.startsWith(needle)) ? 1 : c.label.toLowerCase().includes(needle) ? 2 : 3;
  };
  const hits = (typed ? choices.filter((c) => rank(c) < 3).sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label)) : choices).slice(0, 8);
  const exact = choices.some((c) => c.category.name.toLowerCase() === needle);
  const choose = (id: string): void => { onPick(id); setQ(''); setOpen(false); setAdding(false); };

  return (
    <div className="catpick" ref={root}>
      <input className="fx" role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off" aria-label={label}
        placeholder={placeholder} value={open ? q : shown}
        onFocus={() => { setOpen(true); setQ(''); }} onClick={() => { if (!open) { setOpen(true); setQ(''); } }}
        onBlur={(e) => { if (!(e.relatedTarget && root.current?.contains(e.relatedTarget as Node))) { setOpen(false); setAdding(false); } }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setAdding(false); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const first = hits[0]; if (first) choose(first.id); } if (e.key === 'Escape') setOpen(false); }} />
      {open && (
        <div className="suggest" role="listbox" id={listId} aria-label={`${label} suggestions`}>
          {!typed && hasChoice && <button type="button" role="option" aria-selected="false" className="sug" onMouseDown={keep} onClick={() => choose('')}><span>{noneLabel}</span></button>}
          {hits.map((c) => (
            <button type="button" role="option" aria-selected="false" key={c.id} className="sug" onMouseDown={keep} onClick={() => choose(c.id)}>
              <span className="lead"><Coin look={c.look} size="sm" /><span>{c.category.name}</span></span>
              <span className="sub">{c.hint}</span>
            </button>
          ))}
          {typed && !exact && !adding && (
            <button type="button" className="sug add" onMouseDown={keep} onClick={() => setAdding(true)}><span>{addLabel(typed)}</span><span aria-hidden="true">{Icon.plus}</span></button>
          )}
          {typed && !exact && adding && <div className="sug-new">{renderAdd(typed, choose)}</div>}
        </div>
      )}
    </div>
  );
}

/**
 * Choose a category by typing, then optionally a subcategory by typing. Both suggest as you type, and both offer to add
 * what was typed when nothing matches. The value is the subcategory when one is chosen, otherwise the main category.
 */
export function CategoryPicker({ value, categories, onChange, onCreate }: {
  value: string;
  categories: Category[];
  onChange: (id: string) => void;
  onCreate: (name: string, parentId?: string) => Promise<Category>;
}): ReactNode {
  const live = categories.filter((c) => !c.archived);
  const mains = live.filter((c) => !c.parentId);
  const selected = live.find((c) => c.id === value);
  const main = selected?.parentId ? live.find((c) => c.id === selected.parentId) : selected;
  const sub = selected?.parentId ? selected : undefined;
  const [parent, setParent] = useState('');
  const mainName = (id: string | undefined): string => mains.find((m) => m.id === id)?.name ?? '';
  // Main categories first; typing also finds a subcategory by name, and choosing one fills in both boxes.
  const mainChoices: Choice[] = [...mains, ...live.filter((c) => c.parentId)].map((c) => ({
    id: c.id, label: c.parentId ? `${mainName(c.parentId)} › ${c.name}` : c.name, hint: c.parentId ? `in ${mainName(c.parentId)}` : 'Main category', category: c, look: categoryLook(c, live),
  }));
  const subChoices: Choice[] = main ? live.filter((c) => c.parentId === main.id).map((c) => ({ id: c.id, label: c.name, hint: `in ${main.name}`, category: c, look: categoryLook(c, live) })) : [];
  const create = async (name: string, parentId: string | undefined, done: (id: string) => void): Promise<void> => {
    const made = await onCreate(name, parentId).catch(() => null); // the reason was already shown
    if (made) done(made.id);
  };

  return (
    <>
      <TypeAhead label="Category" placeholder="Type to find a category" shown={main?.name ?? ''} choices={mainChoices} noneLabel="No category" hasChoice={!!selected}
        onPick={onChange} addLabel={(t) => `Add “${t}” as a new category`}
        renderAdd={(typed, done) => (
          <>
            <span>New category “{typed}”</span>
            <Select value={parent} onChange={setParent} label="Put it under"><option value="">A main category on its own</option>{mains.map((m) => <option key={m.id} value={m.id}>Under {m.name}</option>)}</Select>
            <button type="button" className="btn primary block" onMouseDown={(e) => e.preventDefault()} onClick={() => void create(typed, parent || undefined, done)}>Add category</button>
          </>
        )} />
      {main && (
        <div style={{ marginTop: 10 }}>
          <span className="lbl" style={{ marginTop: 0 }}>Subcategory (optional)</span>
          <TypeAhead label="Subcategory" placeholder={`Type to find one in ${main.name}`} shown={sub?.name ?? ''} choices={subChoices} noneLabel="No subcategory" hasChoice={!!sub}
            onPick={(id) => onChange(id || main.id)} addLabel={(t) => `Add “${t}” under ${main.name}`}
            renderAdd={(typed, done) => <button type="button" className="btn primary block" onMouseDown={(e) => e.preventDefault()} onClick={() => void create(typed, main.id, done)}>Add “{typed}” under {main.name}</button>} />
        </div>
      )}
    </>
  );
}
