import { evaluate, looksLikeSum } from './calc';

describe('the amount calculator', () => {
  it.each([
    ['50+70', 120], ['200-70', 130], ['3x20', 60], ['3 × 20', 60], ['120/4', 30], ['(120+80)/2', 100], ['₹1,200 + 300', 1500],
    ['2+3*4', 14], ['10-2-3', 5], ['0.1+0.2', 0.3], ['100/3', 33.33], ['-5+10', 5], ['1,00,000+1', 100001],
  ])('works out %s as %s', (text, value) => { expect(evaluate(text)).toBe(value); });

  it.each(['', '+', '5+', '5++5', '(5', '5)', '5/0', 'abc', '5+a', '1..2', '2**3', '5%2', 'alert(1)', '1e5+1', '9'.repeat(30)])('refuses %s', (text) => {
    expect(evaluate(text)).toBeNull();
  });

  it('only calls it a sum when an operator sits between numbers', () => {
    expect(looksLikeSum('50+70')).toBe(true);
    expect(looksLikeSum('3x20')).toBe(true);
    expect(looksLikeSum('1,200')).toBe(false);
    expect(looksLikeSum('250')).toBe(false);
    expect(looksLikeSum('tea')).toBe(false);
  });
});
