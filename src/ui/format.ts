import { addDays, fromISO, type ISODate } from '../domain/dates';
import { evaluate, looksLikeSum } from '../domain/calc';
import { formatRupees as plainRupees, toPaise, type FormatOptions, type Paise } from '../domain/money';

/** A narrow no-break space: the small gap shown after the ₹ and after a sign, which never wraps onto the next line. */
const GAP = '\u202F';

/** ₹ 1,40,000 as shown on screen: a small gap between the ₹ and the number. A figure with a sign puts the gap after the sign instead ("− ₹5,000"), so it never carries two. Backups and exports keep the plain text. */
export function formatRupees(paise: Paise, options?: FormatOptions): string {
  const text = plainRupees(paise, options);
  return /^[−+]/.test(text) ? text.replace(/^([−+])/, `$1${GAP}`) : text.replace('₹', `₹${GAP}`);
}

/** A subtraction shown beside a figure, such as "− ₹5,000". */
export const minusRupees = (paise: Paise): string => `−${GAP}${plainRupees(paise)}`;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "21 Nov" */
export function shortDate(iso: ISODate): string {
  const d = fromISO(iso);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

/** "Today, 21 Nov", "Yesterday, 20 Nov" or "19 Nov". */
export function dayLabel(iso: ISODate, today: ISODate): string {
  if (iso === today) return `Today, ${shortDate(iso)}`;
  if (iso === addDays(today, -1)) return `Yesterday, ${shortDate(iso)}`;
  return shortDate(iso);
}

export function longToday(today: ISODate): string {
  const d = fromISO(today);
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Read what the user typed in an amount box, in rupees. Returns null if it is not a positive amount. */
export function parseRupeesInput(text: string, { allowZero = false } = {}): Paise | null {
  const t = text.trim();
  if (looksLikeSum(t)) {
    // A sum such as "50+70" or "200-70": the amount is what it works out to.
    const v = evaluate(t);
    if (v === null) return null;
    const p = Math.round(v * 100);
    return p > 0 || (allowZero && p === 0) ? p : null;
  }
  if (!/^[₹\s]*\d[\d,]*(\.\d{1,2})?$/.test(t)) return null;
  try {
    const p = toPaise(t);
    return p > 0 || (allowZero && p === 0) ? p : null;
  } catch {
    return null;
  }
}

/** What a sum in an amount box works out to, for showing under the box ("= ₹120"). Empty for plain amounts and for sums that do not work out. */
export function sumHint(text: string): string {
  if (!looksLikeSum(text)) return '';
  const p = parseRupeesInput(text);
  return p === null ? '' : `= ${formatRupees(p)}`;
}

/** Plain-text amount for an input box: 1200 paise-rupees as "1200", no symbol. */
export const toInputText = (p: Paise): string => (p % 100 === 0 ? String(p / 100) : (p / 100).toFixed(2));
