import { speech } from './spoken';
import { evaluate } from './calc';
import { findCategoryByPath } from './categories';
import { addDays, type ISODate } from './dates';
import type { Account, Category, EntryType, Person } from './model';
import type { Paise } from './money';

export interface ParseContext {
  today: ISODate;
  accounts: Account[];
  categories: Category[];
  people: Person[];
  /** Words the user has taught the app: keyword (lower case) to category id. */
  rules: Record<string, string>;
  defaultAccountId: string;
}

export interface ParsedItem {
  raw: string;
  type: EntryType;
  amount: Paise;
  description: string;
  date: ISODate;
  accountId: string;
  toAccountId?: string;
  categoryId: string | null;
  /** Set when no category matched, so the app can suggest creating one. */
  newCategoryName: string | null;
  personName?: string;
  /** The user said the money came out of the Emergency fund. */
  fromFund?: boolean;
  /** Part of an expense that someone else paid ("sangam 5000, father paid 2000"). */
  othersShare?: Paise;
}

export interface ParseResult {
  items: ParsedItem[];
  /** Pieces of the sentence that had no amount. */
  ignored: string[];
}

/** Built-in keywords. Each maps to a category path in the starter list. */
const KEYWORDS: [RegExp, string][] = [
  [/\b(tea|chai|coffee)\b/i, 'Food › Tea'],
  [/\b(juice|soda|cold coffee|milkshake|lassi|smoothie|cool drink)\b/i, 'Food › Beverages'],
  [/\b(snacks?|samosa|biscuits?|chips|vada|bajji|bonda|puff)\b/i, 'Food › Snacks'],
  [/\blunch\b/i, 'Food › Lunch'],
  [/\bdinner\b/i, 'Food › Dinner'],
  [/\b(salad|sprouts|oats|healthy food)\b/i, 'Food › Healthy food'],
  [/\b(breakfast|meals?|hotel|restaurant|biryani|tiffin|dosa|parotta)\b/i, 'Food › Eating out'],
  [/\b(groceries|grocery|vegetables?|milk|fruits?|provisions?|rice)\b/i, 'Food › Groceries'],
  [/\b(petrol|fuel|diesel)\b/i, 'Transport › Petrol'],
  [/\b(cab|ola|uber|taxi)\b/i, 'Transport › Taxi'],
  [/\b(car wash|car service|parking|toll)\b/i, 'Transport › Car'],
  [/\b(auto|bus|metro|train)\b/i, 'Transport › Auto and bus'],
  [/\b(recharge|dth|data pack)\b/i, 'Bills › Recharges'],
  [/\b(mobile bill|phone bill)\b/i, 'Bills › Mobile'],
  [/\b(electricity|eb bill|current bill)\b/i, 'Bills › Electricity'],
  [/\b(netflix|prime|hotstar|spotify|subscription)\b/i, 'Bills › Subscriptions'],
  [/\bemi\b/i, 'EMI'],
  [/\brent\b/i, 'Rent'],
  [/\bhospital\b/i, 'Health › Hospital'],
  [/\b(medicine|medicines|medical|pharmacy|tablets?)\b/i, 'Health › Medicine'],
  [/\b(doctor|clinic|consultation|dentist)\b/i, 'Health › Doctor'],
  [/\b(laundry|ironing|dhobi)\b/i, 'Apparel › Laundry'],
  [/\b(shoes|chappal|sandals)\b/i, 'Apparel › Shoes'],
  [/\b(shirt|clothes|dress|jeans|saree|tshirt|t-shirt)\b/i, 'Apparel › Clothing'],
  [/\b(kitchen|utensils?|gas cylinder)\b/i, 'Household › Kitchen'],
  [/\b(furniture|chair|table|mattress|sofa)\b/i, 'Household › Furniture'],
  [/\b(repair|plumber|electrician|carpenter)\b/i, 'Household › Repairs'],
  [/\b(haircut|salon|barber|shave)\b/i, 'Personal care › Haircut'],
  [/\b(soap|shampoo|toothpaste|cream|personal care)\b/i, 'Personal care › Products'],
  [/\b(movie|film|cinema)\b/i, 'Entertainment › Movie'],
  [/\b(bowling|games?|outing|amusement|activity|activities)\b/i, 'Entertainment › Activities'],
  [/\bsangam\b/i, 'Sangam'],
  [/\b(gift|present)\b/i, 'Gift'],
  [/\b(trip|tour|travel)\b/i, 'Trip'],
  [/\b(diwali|pongal|festival)\b/i, 'Festival'],
  [/\b(bag)\b/i, 'Shopping'],
];

const AMOUNT = /(?:₹|\brs\.?|\brupees?\b)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|l)?\b/i;
const CURRENCY_WORDS = /(?:₹|\brs\.?(?=\s|\d|$)|\brupees?\b)/gi;
const FILLER = /\b(for|on|from|to|paid|pay|spent|spend|bought|buy|got|the|a|an|of|at|in|by|via|using|today|yesterday|my|i|have|had)\b/gi;

const LEND = /\b(lent|lend|loaned|loan to)\b/i;
const REPAID = /\b(returned|paid back|gave back|got back|repaid|gave me back)\b/i;
const SENT = /\b(sent|gave me)\b/i;
const REWARD = /\b(rewards?|cashback|cash back)\b/i;
const INCOME = /\b(salary|received|credited|bonus)\b/i;
const TRANSFER = /\b(transfer|transferred)\b/i;
const SEETTU = /\bseettu\b/i;
/** "from emergency fund", "from my emergency", "from the fund". A bare "fund" only counts after "from", so "mutual fund" is left alone. */
const FROM_FUND = /\b(?:from|out of|using)\s+(?:the\s+|my\s+)?(?:emergency(?:\s+fund)?|fund)\b|\bemergency\s+fund\b/i;

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const capitalise = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const isNumberToken = (t: string): boolean => /^(?:₹|rs\.?)?\d[\d,]*(?:\.\d+)?k?$/i.test(t);
const isCurrencyToken = (t: string): boolean => /^(?:₹|rs\.?|rupees?)$/i.test(t);

/** "20 plus 30 tea", "3 x 20 tea", "200 minus 70 dinner": work the sum out, so the item carries one amount. */
const SUM_CHAIN = /(?:₹|\brs\.?\s*)?\d[\d,]*(?:\.\d+)?(?:\s*(?:[+×÷*]|(?<=\d)\s*x\s*(?=\d)|(?<=\s)-(?=\s))\s*(?:₹|\brs\.?\s*)?\d[\d,]*(?:\.\d+)?)+/gi;
export function foldSums(text: string): string {
  const spoken = text.replace(/\bplus\b/gi, '+').replace(/\bminus\b/gi, ' - ').replace(/\b(?:times|into)\b/gi, '×').replace(/\bdivided by\b/gi, '÷');
  return spoken.replace(SUM_CHAIN, (m) => {
    const v = evaluate(m);
    return v !== null && v > 0 ? String(v) : m;
  });
}

/**
 * Who pays part of an item, said inside it: "200 for dinner where ravi paid 70 on that", "... ravi has to send 70 in that".
 * The second half of "... paid 70 on that or has to send 70 in that" says the same thing again, so it is part of the same clause.
 */
const SHARE_VERB = '(?:paid|pays|will pay|covered|covers|chipped in|sends|will send|(?:has|have|had|needs?) to (?:send|pay|give)|owes|should (?:pay|send)|to send|to pay)';
const SHARE_AMOUNT = '(?:₹|rs\\.?\\s*)?\\d[\\d,]*(?:\\.\\d+)?(?:\\s*(?:k|thousand))?';
const SHARE_THAT = '(?:\\s+(?:on|in|for|of|towards?)\\s+(?:that|it|this))?';
const SHARE_CLAUSE = new RegExp(
  `(?:\\b(?:where|and|but|with|while|which|if)\\s+)?(?:person\\s+)?([A-Za-z][A-Za-z.'-]*(?:\\s+[A-Za-z][A-Za-z.'-]*)?)\\s+${SHARE_VERB}\\s+(${SHARE_AMOUNT})${SHARE_THAT}(?:\\s+or\\s+(?:(?:he|she|they)\\s+)?${SHARE_VERB}\\s+${SHARE_AMOUNT}${SHARE_THAT})?`,
  'gi',
);
/** "150 has to pay by x person", "150 to be paid by ravi", "150 paid by father". */
const BY_VERB = '(?:(?:is|was|will|has|have|had|needs?|to|be|been|gets?|got)\\s+){0,4}(?:pay|paid|send|sent|give|given|covered|owed)';
const SHARE_BY = new RegExp(`(${SHARE_AMOUNT})\\s+${BY_VERB}\\s+by\\s+(?:person\\s+)?([A-Za-z][A-Za-z.'-]*)(?:\\s+person)?`, 'gi');
/** "ravi's share 150", "ravi's share is 150". */
const SHARE_OF = new RegExp(`([A-Za-z][A-Za-z.-]*)['’]s\\s+share(?:\\s+(?:is|will be))?\\s+(${SHARE_AMOUNT})`, 'gi');
const NOT_A_PERSON = /^(i|me|we|you|he|she|they|it|that|this|who|someone|everyone|where|and|but|with|for|on|of)$/i;
const toPaiseText = (t: string): number => {
  const m = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand)?/i.exec(t);
  return m ? Math.round(parseFloat((m[1] as string).replace(/,/g, '')) * (m[2] ? 1000 : 1) * 100) : 0;
};

interface ShareHit { start: number; end: number; who: string; amount: string }

const validWho = (who: string): boolean => {
  const words = who.trim().split(/\s+/);
  return !(words.some((w) => NOT_A_PERSON.test(w) && words.length === 1) || (words.length > 1 && NOT_A_PERSON.test(words[words.length - 1] as string)));
};

/** Every place in the text where someone is said to pay part of something, whichever way round it is worded. */
function shareHits(text: string): ShareHit[] {
  const hits: ShareHit[] = [];
  for (const m of text.matchAll(SHARE_CLAUSE)) hits.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, who: m[1] as string, amount: m[2] as string });
  for (const m of text.matchAll(SHARE_BY)) hits.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, who: m[2] as string, amount: m[1] as string });
  for (const m of text.matchAll(SHARE_OF)) hits.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, who: m[1] as string, amount: m[2] as string });
  const sorted = hits.filter((h) => validWho(h.who)).sort((x, y) => x.start - y.start || y.end - x.end);
  return sorted.filter((h, i) => i === 0 || h.start >= (sorted[i - 1] as ShareHit).end);
}

/** Take a share clause out of a sentence piece. Returns the piece without it, and who pays how much. */
function pullShare(seg: string, ctx: ParseContext): { text: string; share?: { personName: string; amount: Paise } } {
  for (const h of shareHits(seg)) {
    const rest = (seg.slice(0, h.start) + ' ' + seg.slice(h.end)).replace(/\s+/g, ' ').trim().replace(/\s+(?:where|and|but|with|while|which|if|that)$/i, '');
    const main = AMOUNT.exec(rest);
    if (!main) return { text: seg };
    const amount = toPaiseText(h.amount);
    const mainAmount = toPaiseText(main[0].replace(CURRENCY_WORDS, ' '));
    if (!(amount > 0) || amount > mainAmount) return { text: seg };
    const who = h.who.trim();
    return { text: rest, share: { personName: findPerson(who, ctx.people) ?? capitalise(who.toLowerCase()), amount } };
  }
  return { text: seg };
}

/** Cut a sentence into one piece per item: at commas, "and", "then", and between "20 tea 100 petrol". */
export function splitSegments(text: string): string[] {
  // Protect thousands separators ("1,200") so they are not mistaken for item separators.
  const pieces = text
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1\uE000')
    .split(/[,;\n]|\s+(?:and|then)\s+/i)
    .map((s) => s.trim().replace(/\uE000/g, ','))
    .filter(Boolean);
  const out: string[] = [];
  for (const raw of pieces) {
    // A share clause holds its own amount; keep it whole so it is not cut into an item of its own.
    const hits = shareHits(raw);
    const hidden = hits.map((h) => raw.slice(h.start, h.end));
    let piece = raw;
    for (let i = hits.length - 1; i >= 0; i -= 1) piece = piece.slice(0, (hits[i] as ShareHit).start) + `§${i}§` + piece.slice((hits[i] as ShareHit).end);
    const tokens = piece.split(/\s+/);
    // "tea 20 rupees petrol 100 rupees": the amount comes after the thing, so each item ends at its amount.
    const numberAt = tokens.map((t) => isNumberToken(t));
    const amountsAfter = numberAt.filter(Boolean).length >= 2 && !numberAt[0] && !isCurrencyToken(tokens[0] as string)
      && (numberAt[tokens.length - 1] || (isCurrencyToken(tokens[tokens.length - 1] as string) && numberAt[tokens.length - 2]))
      && !tokens.some((t) => /^(?:for|on|of|from|to|by)$/i.test(t));
    if (amountsAfter) {
      let item: string[] = [];
      for (let i = 0; i < tokens.length; i += 1) {
        item.push(tokens[i] as string);
        if (numberAt[i] && !isCurrencyToken(tokens[i + 1] ?? '')) { out.push(item.join(' ')); item = []; }
        else if (isCurrencyToken(tokens[i] as string) && numberAt[i - 1]) { out.push(item.join(' ')); item = []; }
      }
      if (item.length) out.push(item.join(' '));
      continue;
    }
    let chunk: string[] = [];
    let seenNumber = false;
    let wordAfterNumber = false;
    for (const t of tokens) {
      if (isNumberToken(t)) {
        if (seenNumber && wordAfterNumber) {
          // A second amount after a description: start a new item, moving a trailing "rs" along.
          const carry: string[] = [];
          while (chunk.length && isCurrencyToken(chunk[chunk.length - 1] as string)) carry.unshift(chunk.pop() as string);
          out.push(chunk.join(' '));
          chunk = [...carry];
          wordAfterNumber = false;
        }
        seenNumber = true;
      } else if (seenNumber && !isCurrencyToken(t) && !/^(for|on|of)$/i.test(t)) {
        wordAfterNumber = true;
      }
      chunk.push(t);
    }
    if (chunk.length) out.push(chunk.join(' '));
    for (let i = out.length - 1; i >= 0 && hidden.length; i -= 1) out[i] = (out[i] as string).replace(/§(\d+)§/g, (_m, n: string) => hidden[Number(n)] ?? '');
  }
  return out;
}

function aliasesFor(account: Account): string[] {
  const full = account.name.toLowerCase();
  const first = full.split(/\s+/)[0] ?? full;
  return [...new Set([full, first.length >= 4 ? first : full])];
}

function accountMentions(seg: string, accounts: Account[]): { account: Account; index: number; match: string }[] {
  const found: { account: Account; index: number; match: string }[] = [];
  for (const account of accounts) {
    if (account.archived) continue;
    for (const alias of aliasesFor(account)) {
      const m = new RegExp(`\\b${escapeRe(alias)}(?:\\s+(?:bank|pay|account))?\\b`, 'i').exec(seg);
      if (m) {
        found.push({ account, index: m.index, match: m[0] });
        break;
      }
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function findPerson(seg: string, people: Person[]): string | undefined {
  for (const p of people) if (new RegExp(`\\b${escapeRe(p.name)}\\b`, 'i').test(seg)) return p.name;
  return undefined;
}

/** First capitalised-looking word after (or before) a trigger, for people who are not saved yet. */
function guessPerson(original: string, trigger: RegExp, after: boolean): string | undefined {
  const m = trigger.exec(original);
  if (!m) return undefined;
  const region = after ? original.slice(m.index + m[0].length) : original.slice(0, m.index);
  const words = region.split(/\s+/).filter((w) => /^[A-Za-z]+$/.test(w) && !FILLER_TEST.test(w) && !isCurrencyToken(w));
  const w = after ? words[0] : words[words.length - 1];
  return w ? capitalise(w.toLowerCase()) : undefined;
}
const FILLER_TEST = /^(for|on|from|to|paid|the|a|an|of|at|in|by|today|yesterday|my|me)$/i;

function categorise(
  description: string,
  ctx: ParseContext,
): { categoryId: string | null; newCategoryName: string | null } {
  const lower = description.toLowerCase();
  for (const [keyword, categoryId] of Object.entries(ctx.rules)) {
    if (new RegExp(`\\b${escapeRe(keyword)}\\b`, 'i').test(lower) && ctx.categories.some((c) => c.id === categoryId && !c.archived)) {
      return { categoryId, newCategoryName: null };
    }
  }
  for (const [re, path] of KEYWORDS) {
    if (re.test(lower)) {
      const cat = findCategoryByPath(path, ctx.categories);
      if (cat) return { categoryId: cat.id, newCategoryName: null };
    }
  }
  const name = capitalise(description.split(/\s+/).slice(0, 3).join(' ').toLowerCase());
  return { categoryId: null, newCategoryName: name || null };
}

function parseSegment(seg: string, ctx: ParseContext): ParsedItem | null {
  const am = AMOUNT.exec(seg);
  if (!am) return null;
  const mult = /^k|thousand$/i.test(am[2] ?? '') ? 1000 : /^l/i.test(am[2] ?? '') ? 100000 : 1;
  const amount = Math.round(parseFloat((am[1] as string).replace(/,/g, '')) * mult * 100);
  if (!(amount > 0)) return null;

  let work = seg.slice(0, am.index) + ' ' + seg.slice(am.index + am[0].length);
  const original = work;
  const date = /\byesterday\b/i.test(seg) ? addDays(ctx.today, -1) : ctx.today;

  // Accounts mentioned in the sentence, and the words that named them.
  const mentions = accountMentions(work, ctx.accounts);
  for (const m of mentions) work = work.replace(new RegExp(`(?:\\b(?:from|in|to|via|using|by)\\s+)?${escapeRe(m.match)}`, 'i'), ' ');

  let type: EntryType = 'expense';
  let personName: string | undefined;
  let accountId = ctx.defaultAccountId;
  let toAccountId: string | undefined;
  let defaultDescription = 'Spending';

  const known = findPerson(original, ctx.people);
  const fromFund = FROM_FUND.test(original);

  if (TRANSFER.test(original) || (mentions.length >= 2 && /\bto\b/i.test(original))) {
    if (mentions.length >= 2) {
      type = 'transfer';
      accountId = (mentions[0] as (typeof mentions)[number]).account.id;
      toAccountId = (mentions[1] as (typeof mentions)[number]).account.id;
      defaultDescription = 'Transfer';
    }
  }
  if (type === 'expense') {
    if (LEND.test(original)) {
      type = 'lend';
      personName = known ?? guessPerson(original, LEND, true);
      defaultDescription = personName ? `Lent to ${personName}` : 'Lent';
    } else if (REPAID.test(original)) {
      type = 'repayment';
      personName = known ?? guessPerson(original, REPAID, false);
      defaultDescription = personName ? `Repaid by ${personName}` : 'Repayment';
    } else if (SENT.test(original)) {
      type = SEETTU.test(original) ? 'family_support' : 'pass_through_in';
      personName = known ?? guessPerson(original, SENT, false);
      defaultDescription = type === 'family_support' ? 'Family support' : personName ? `Sent by ${personName}` : 'Money received';
    } else if (SEETTU.test(original)) {
      type = 'seettu_instalment';
      defaultDescription = 'Seettu instalment';
    } else if (REWARD.test(original)) {
      type = 'reward';
      defaultDescription = 'Reward';
    } else if (INCOME.test(original)) {
      type = 'income';
      defaultDescription = 'Income';
    }
  }

  if (mentions.length >= 1 && type !== 'transfer') accountId = (mentions[0] as (typeof mentions)[number]).account.id;
  else if (type === 'reward') accountId = ctx.accounts.find((a) => a.kind === 'wallet' && !a.archived)?.id ?? accountId;

  const description = capitalise(
    work
      .replace(CURRENCY_WORDS, ' ')
      .replace(LEND, ' ')
      .replace(REPAID, ' ')
      .replace(SENT, ' ')
      .replace(TRANSFER, ' ')
      .replace(FROM_FUND, ' ')
      .replace(personName ? new RegExp(`\\b${escapeRe(personName)}\\b`, 'i') : /$^/, ' ')
      .replace(FILLER, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  const purpose = description;
  const label = description || defaultDescription;

  const cat = type === 'expense' ? categorise(label, ctx) : { categoryId: null, newCategoryName: null };
  return {
    raw: seg,
    type,
    amount,
    description: type === 'pass_through_in' && purpose ? `${defaultDescription}, for ${purpose}` : type === 'lend' || type === 'repayment' || type === 'pass_through_in' ? defaultDescription : label,
    date,
    accountId,
    ...(toAccountId ? { toAccountId } : {}),
    categoryId: cat.categoryId,
    newCategoryName: cat.newCategoryName,
    ...(personName ? { personName } : {}),
    ...(fromFund && type === 'expense' ? { fromFund: true } : {}),
  };
}

/** Turn a typed or spoken sentence into entries to preview. Always shown to the user before saving. */
function takeShare(seg: string, ctx: ParseContext, previous: ParsedItem | undefined): boolean {
  const t = seg.trim();
  const hit = shareHits(t).find((h) => h.start === 0 && t.slice(h.end).trim() === '');
  if (!hit || !previous || previous.type !== 'expense') return false;
  const amount = toPaiseText(hit.amount);
  if (!(amount > 0) || amount > previous.amount) return false;
  const words = hit.who.trim();
  const known = findPerson(words, ctx.people);
  if (!known && (words.split(/\s+/).length > 2 || /^(i|me|we|you)$/i.test(words))) return false;
  previous.othersShare = amount;
  previous.personName = known ?? capitalise(words.toLowerCase());
  return true;
}

export function parseEntries(text: string, ctx: ParseContext): ParseResult {
  const items: ParsedItem[] = [];
  const ignored: string[] = [];
  for (const folded of splitSegments(foldSums(speech(text)))) {
    if (takeShare(folded, ctx, items[items.length - 1])) continue;
    const { text: cleaned, share } = pullShare(folded, ctx);
    const item = parseSegment(cleaned, ctx);
    if (item && share && item.type === 'expense' && share.amount <= item.amount) { item.othersShare = share.amount; item.personName = share.personName; }
    if (item) items.push(item);
    else ignored.push(folded);
  }
  return { items, ignored };
}
