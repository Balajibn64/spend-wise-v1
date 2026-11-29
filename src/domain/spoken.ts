/**
 * Speech recognition hands back what it heard, not what a person would type: "two hundred fifty rupees on lunch",
 * "one fifty for auto", "patrol". This turns that into the plain form the sentence reader already understands.
 */
const UNITS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const TEENS: Record<string, number> = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const MAGNITUDE: Record<string, number> = { hundred: 100, thousand: 1000, lakh: 100_000, lakhs: 100_000, lac: 100_000, lacs: 100_000, crore: 10_000_000, crores: 10_000_000 };
const SMALL = /^\d{1,3}$/;

type Kind = 'unit' | 'teen' | 'tens' | 'mag' | 'digits' | 'and' | 'a' | null;
const kindOf = (w: string): Kind => {
  if (w in UNITS) return 'unit';
  if (w in TEENS) return 'teen';
  if (w in TENS) return 'tens';
  if (w in MAGNITUDE) return 'mag';
  if (SMALL.test(w)) return 'digits';
  if (w === 'and') return 'and';
  if (w === 'a') return 'a';
  return null;
};
const valueOf = (w: string, k: Kind): number => (k === 'unit' ? UNITS[w] : k === 'teen' ? TEENS[w] : k === 'tens' ? TENS[w] : k === 'mag' ? MAGNITUDE[w] : Number(w)) as number;
const MONEY_WORD = /^(?:rs\.?|rupees?|rupaye|rupaya|rupay|₹)$/i;

/** "two hundred fifty" -> 250, "one thousand five hundred" -> 1500, "fifteen hundred" -> 1500, "one fifty" -> 150, "2 hundred" -> 200, "a hundred" -> 100. */
export function wordsToNumbers(text: string): string {
  const parts = text.replace(/\b(twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety)-(one|two|three|four|five|six|seven|eight|nine)\b/gi, '$1 $2').split(/(\s+)/);
  const words: { lower: string; core: string; tail: string; sep: string }[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const m = /^([A-Za-z0-9₹.]*?)([,;:!?.]*)$/.exec(parts[i] as string);
    const core = (m?.[1] ?? parts[i]) as string;
    words.push({ lower: core.toLowerCase(), core, tail: m?.[2] ?? '', sep: parts[i + 1] ?? '' });
  }
  let out = '';
  let n = 0;
  while (n < words.length) {
    const w = words[n] as Word;
    const k0 = kindOf(w.lower);
    const next = words[n + 1];
    // A sequence starts at a number word; a bare digit only counts when a magnitude word follows ("2 hundred"), and "a" only before one ("a hundred").
    const starts = k0 === 'unit' || k0 === 'teen' || k0 === 'tens' || k0 === 'mag'
      || (k0 === 'digits' && !w.tail && !!next && kindOf(next.lower) === 'mag')
      || (k0 === 'a' && !!next && ['hundred', 'thousand', 'lakh'].includes(next.lower));
    if (!starts) { out += w.core + w.tail + w.sep; n += 1; continue; }
    let current = 0, total = 0, seenMag = false, count = 0, last = n;
    for (let m = n; m < words.length; m += 1) {
      const x = words[m] as Word;
      const k = kindOf(x.lower);
      if (k === null || (k === 'digits' && m !== n && !seenMag)) break;
      if (k === 'and') {
        const after = words[m + 1];
        if (!seenMag || x.tail || !after || !['unit', 'teen', 'tens', 'digits'].includes(kindOf(after.lower) as string)) break;
        continue;
      }
      if (k === 'a') current = 1;
      else if (k === 'mag') {
        const v = valueOf(x.lower, k);
        if (v === 100) current = (current || 1) * 100;
        else { total += (current || 1) * v; current = 0; }
        seenMag = true;
      } else {
        const v = valueOf(x.lower, k);
        // "one fifty", "two twenty five": a single digit word followed by a tens word means hundreds.
        const prev = words[m - 1];
        if (k === 'tens' && count === 1 && !seenMag && current >= 1 && current <= 9 && prev && kindOf(prev.lower) === 'unit') current = current * 100 + v;
        else current += v;
      }
      count += 1; last = m;
      if (x.tail) break;
    }
    const lone = count === 1 && !seenMag && k0 === 'unit';
    const moneyNext = words[last + 1] !== undefined && MONEY_WORD.test((words[last + 1] as Word).core);
    if (count === 0 || (lone && !moneyNext)) { out += w.core + w.tail + w.sep; n += 1; continue; }
    const end = words[last] as Word;
    out += String(total + current) + end.tail + end.sep;
    n = last + 1;
  }
  return out;
}

type Word = { lower: string; core: string; tail: string; sep: string };

/* Words speech recognition tends to get wrong for the things people actually log. Applied to whole words only. */
const HEARD: [RegExp, string][] = [
  [/\b(?:patrol|petrole|petro|pet roll)\b/gi, 'petrol'],
  [/\bre[- ]charge\b/gi, 'recharge'],
  [/\b(?:sangum|sangham|sangham|sangan)\b/gi, 'sangam'],
  [/\b(?:seetu|sheetu|seethu|seettu|chit fund|sheettu)\b/gi, 'seettu'],
  [/\b(?:grocery's|grocerys|grosery|groceries)\b/gi, 'groceries'],
  [/\b(?:biriyani|biryani|briyani)\b/gi, 'biryani'],
  [/\b(?:electricity|electric city|current bill)\b/gi, 'electricity'],
  [/\b(?:rupees?|rupaye|rupaya|rupay)\b/gi, 'rupees'],
];

export const fixHearing = (text: string): string => HEARD.reduce((t, [re, to]) => t.replace(re, to), text);

/** Everything done to a spoken or typed sentence before it is read. */
export const speech = (text: string): string => wordsToNumbers(fixHearing(text));
