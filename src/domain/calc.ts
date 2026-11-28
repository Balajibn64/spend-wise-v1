/**
 * A small, safe calculator for amount boxes: + − × ÷ and brackets ("50+70", "200-70", "3x20", "(120+80)/2").
 * It never uses eval. Anything it does not understand gives null.
 */
type Token = { kind: 'num'; value: number } | { kind: 'op'; value: '+' | '-' | '*' | '/' | '(' | ')' };

/** True when the text has an arithmetic operator between numbers, so it is a sum rather than a plain amount. */
export const looksLikeSum = (text: string): boolean => /[\d)]\s*[+\-*/×÷x]\s*[\d(₹]/i.test(text.replace(/,/g, ''));

function tokenize(input: string): Token[] | null {
  const text = input
    .replace(/₹|\brs\.?|\brupees?\b/gi, '')
    .replace(/(?<=[\d)])\s*[x×]\s*(?=[\d(])/gi, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/\s+/g, '');
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if (/[\d.]/.test(ch)) {
      let j = i;
      while (j < text.length && /[\d.]/.test(text[j] as string)) j += 1;
      const raw = text.slice(i, j);
      if (!/^(\d+(\.\d*)?|\.\d+)$/.test(raw)) return null;
      tokens.push({ kind: 'num', value: Number(raw) });
      i = j;
    } else if ('+-*/()'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch as '+' | '-' | '*' | '/' | '(' | ')' });
      i += 1;
    } else return null;
  }
  return tokens;
}

/** The value of the sum, rounded to paise, or null if it is not a valid sum. */
export function evaluate(input: string): number | null {
  const tokens = tokenize(input);
  if (!tokens || tokens.length === 0 || tokens.length > 60) return null;
  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const isOp = (t: Token | undefined, v: string): boolean => t?.kind === 'op' && t.value === v;

  function primary(depth: number): number | null {
    const t = peek();
    if (!t) return null;
    if (t.kind === 'num') { pos += 1; return t.value; }
    if (isOp(t, '(')) {
      if (depth > 8) return null;
      pos += 1;
      const v = sum(depth + 1);
      if (v === null || !isOp(peek(), ')')) return null;
      pos += 1;
      return v;
    }
    if (isOp(t, '-')) { pos += 1; const v = primary(depth); return v === null ? null : -v; }
    return null;
  }
  function product(depth: number): number | null {
    let left = primary(depth);
    while (left !== null && (isOp(peek(), '*') || isOp(peek(), '/'))) {
      const op = (peek() as { value: string }).value;
      pos += 1;
      const right = primary(depth);
      if (right === null) return null;
      if (op === '/' && right === 0) return null;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  function sum(depth: number): number | null {
    let left = product(depth);
    while (left !== null && (isOp(peek(), '+') || isOp(peek(), '-'))) {
      const op = (peek() as { value: string }).value;
      pos += 1;
      const right = product(depth);
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  const result = sum(0);
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
  const rounded = Math.round(result * 100) / 100;
  return Math.abs(rounded) > 1_000_000_000 ? null : rounded;
}
