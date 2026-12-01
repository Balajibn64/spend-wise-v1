import { useEffect, useRef } from 'react';
import type { Nav } from './router';

/** The main screens, in the order of the bottom bar. A swipe moves along this list. */
export const TAB_ORDER = ['/', '/entries', '/people', '/insights'] as const;

/** Where a route sits in the tab list, or -1 when it is not one of the main screens. */
export const tabIndexOf = (hash: string): number => {
  const path = hash.replace(/^#/, '') || '/';
  return TAB_ORDER.findIndex((t) => t === path || (t === '/' && path === ''));
};

export interface Touch { x: number; y: number; t: number }

/** A swipe must be long, mostly sideways and quick; anything slower or more slanted is a scroll or a drag. */
export const MIN_DISTANCE = 70;
export const MAX_MS = 700;
export const EDGE = 24;

/** -1 for a swipe to the right (previous tab), +1 for a swipe to the left (next tab), 0 when it was not a swipe. */
export function swipeDirection(from: Touch, to: Touch): -1 | 0 | 1 {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2 || to.t - from.t > MAX_MS) return 0;
  return dx < 0 ? 1 : -1;
}

/** Places where a sideways gesture belongs to something else: text boxes, sliders, sheets, and anything that scrolls sideways. */
export function belongsToSomethingElse(target: Element | null, appWidth: number, appLeft: number, x: number): boolean {
  if (appWidth > 0 && (x - appLeft < EDGE || appLeft + appWidth - x < EDGE)) return true; // the phone's own back gesture starts at the edge
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    if (el.matches('input, textarea, select, [contenteditable], [role=slider], [role=dialog], .scrim, .sheet')) return true;
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/** Swipe left or right on a main screen to move to the next or previous one. */
export function useSwipeTabs(nav: Nav): void {
  const here = tabIndexOf(nav.path);
  const go = useRef(nav.go);
  useEffect(() => { go.current = nav.go; });
  useEffect(() => {
    if (here < 0) return undefined;
    let start: Touch | null = null;
    const app = document.querySelector<HTMLElement>('.app');
    if (!app) return undefined;
    const onStart = (e: TouchEvent): void => {
      const t = e.touches[0];
      const box = app.getBoundingClientRect();
      start = e.touches.length === 1 && t && !belongsToSomethingElse(e.target as Element, box.width, box.left, t.clientX) ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
    };
    const onEnd = (e: TouchEvent): void => {
      const t = e.changedTouches[0];
      const from = start;
      start = null;
      if (!from || !t || document.querySelector('.sheet')) return;
      const dir = swipeDirection(from, { x: t.clientX, y: t.clientY, t: Date.now() });
      const next = TAB_ORDER[here + dir];
      if (dir !== 0 && next) go.current(next);
    };
    const onCancel = (): void => { start = null; };
    app.addEventListener('touchstart', onStart, { passive: true });
    app.addEventListener('touchend', onEnd, { passive: true });
    app.addEventListener('touchcancel', onCancel, { passive: true });
    return () => { app.removeEventListener('touchstart', onStart); app.removeEventListener('touchend', onEnd); app.removeEventListener('touchcancel', onCancel); };
  }, [here]);
}
