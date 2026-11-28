import type { ReactElement, ReactNode } from 'react';
import type { Account, Category, Entry } from '../domain/model';
import { Icon, categoryIcon } from './icons';

/** The colour language: accounts carry a dot, categories carry a soft tinted coin. */
export type Hue = 'teal' | 'marigold' | 'magenta' | 'peacock' | 'plum' | 'indigo' | 'orange';
const DOT_ORDER: Hue[] = ['peacock', 'teal', 'marigold', 'plum'];
const COIN_ORDER: Hue[] = ['marigold', 'peacock', 'indigo', 'magenta', 'teal', 'plum', 'orange'];
const STARTER_HUE: Record<string, Hue> = { food: 'marigold', transport: 'peacock', bills: 'indigo', festival: 'magenta', health: 'teal', shopping: 'plum', other: 'orange' };

const hash = (s: string): number => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/** A dot colour per account, by order, so it stays the same every time. The wallet is always orange. */
export function accountHue(account: Account, accounts: Account[]): Hue {
  if (account.kind === 'wallet') return 'orange';
  const order = accounts.filter((a) => a.kind !== 'wallet' && !a.archived).findIndex((a) => a.id === account.id);
  return DOT_ORDER[(order < 0 ? hash(account.id) : order) % DOT_ORDER.length] as Hue;
}

export interface Look { hue: Hue; icon: ReactElement }

/** Coin colour and icon for a category. A subcategory wears its main category's colour. */
export function categoryLook(category: Category | undefined, categories: Category[]): Look {
  if (!category) return { hue: 'indigo', icon: Icon.coins };
  const main = category.parentId ? (categories.find((c) => c.id === category.parentId) ?? category) : category;
  const hue = STARTER_HUE[main.name.trim().toLowerCase()] ?? (COIN_ORDER[hash(main.name.toLowerCase()) % COIN_ORDER.length] as Hue);
  return { hue, icon: categoryIcon(category.name === main.name ? main.name : category.name) };
}

/** Coin colour and icon for any entry: its category if it is spending, otherwise its kind. */
export function entryLook(e: Entry, categories: Category[]): Look {
  switch (e.type) {
    case 'expense': { const l = categoryLook(categories.find((c) => c.id === e.categoryId), categories); return e.categoryId ? l : { hue: 'indigo', icon: Icon.coins }; }
    case 'income': return { hue: 'teal', icon: Icon.cash };
    case 'family_support': case 'pass_through_in': return { hue: 'plum', icon: Icon.people };
    case 'reward': return { hue: 'marigold', icon: Icon.sparkle };
    case 'transfer': return { hue: 'indigo', icon: Icon.transfer };
    case 'lend': case 'repayment': return { hue: 'peacock', icon: Icon.hand };
    case 'seettu_instalment': case 'seettu_payout': return { hue: 'plum', icon: Icon.pig };
    case 'set_aside': case 'fund_release': return { hue: 'teal', icon: Icon.pig };
  }
}

export function Coin({ look, size }: { look: Look; size?: 'sm' | 'lg' }): ReactNode {
  return <span className={`coin c-${look.hue}${size ? ` ${size}` : ''}`} aria-hidden="true">{look.icon}</span>;
}

/** A person's round initial, in a colour taken from their name. */
export function Avatar({ name, index }: { name: string; index?: number }): ReactNode {
  // By order when the person's position is known, so neighbours never share a colour; otherwise from the name.
  const hue = COIN_ORDER[(index ?? hash(name.toLowerCase())) % COIN_ORDER.length] as Hue;
  return <span className={`avatar c-${hue}`} aria-hidden="true">{name.trim().charAt(0).toUpperCase() || '?'}</span>;
}

export const hueVar = (h: Hue): string => `var(--c-${h})`;

/** A shade of the hue dark enough for bars and pie slices on a white or dark surface. */
export const hueFg = (h: Hue): string => `var(--t-${h}-fg)`;
