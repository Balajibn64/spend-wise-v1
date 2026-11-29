import { parseEntries, type ParseContext } from './parser';
import { speech } from './spoken';

/**
 * Speech recognition offers several guesses for what was said. The first is its favourite, but a later one can be the one that
 * makes sense as entries ("100 for petrol" over "100 for patrol"). Keep the favourite unless another reads clearly better.
 */
export function bestHeard(candidates: string[], ctx: ParseContext): string {
  const score = (text: string): number => {
    const r = parseEntries(text, ctx);
    return r.items.reduce((n, i) => n + 3 + (i.categoryId ? 2 : 0) + (i.amount > 0 ? 1 : 0), 0) - r.ignored.length * 3;
  };
  let best = candidates[0] ?? '';
  let top = score(best);
  for (const c of candidates.slice(1)) {
    const s = score(c);
    if (s > top) { best = c; top = s; }
  }
  return speech(best);
}
