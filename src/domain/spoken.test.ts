import { CTX } from './fixtures';
import { parseEntries } from './parser';
import { fixHearing, speech, wordsToNumbers } from './spoken';
import { bestHeard } from './voice';

describe('wordsToNumbers', () => {
  it.each([
    ['twenty rupees for tea', '20 rupees for tea'],
    ['two hundred fifty for lunch', '250 for lunch'],
    ['two hundred and fifty for lunch', '250 for lunch'],
    ['one thousand five hundred for rent', '1500 for rent'],
    ['fifteen hundred for recharge', '1500 for recharge'],
    ['thirty thousand salary', '30000 salary'],
    ['two lakh', '200000'],
    ['one fifty for auto', '150 for auto'],
    ['two fifty for biryani', '250 for biryani'],
    ['twenty five rupees for tea', '25 rupees for tea'],
    ['fifty-five for milk', '55 for milk'],
    ['a hundred for petrol', '100 for petrol'],
    ['hundred and twenty for lunch', '120 for lunch'],
    ['2 hundred on dinner', '200 on dinner'],
    ['5 thousand for rent', '5000 for rent'],
    ['five rupees for tea', '5 rupees for tea'],
  ])('%s', (said, typed) => expect(wordsToNumbers(said)).toBe(typed));
  it('leaves ordinary words and digits alone', () => {
    expect(wordsToNumbers('one plus phone 500')).toBe('one plus phone 500');
    expect(wordsToNumbers('20 for tea, 100 for petrol')).toBe('20 for tea, 100 for petrol');
    expect(wordsToNumbers('a tea 20')).toBe('a tea 20');
  });
  it('keeps commas and line breaks', () => {
    expect(wordsToNumbers('twenty for tea, hundred for petrol\nfifty milk')).toBe('20 for tea, 100 for petrol\n50 milk');
  });
  it('does not join two amounts said one after another', () => {
    expect(wordsToNumbers('twenty for tea and hundred for petrol')).toBe('20 for tea and 100 for petrol');
    expect(wordsToNumbers('tea twenty petrol hundred')).toBe('tea 20 petrol 100');
  });
});

describe('fixHearing', () => {
  it('corrects words speech recognition gets wrong', () => {
    expect(fixHearing('100 for patrol')).toBe('100 for petrol');
    expect(fixHearing('sangum 5000')).toBe('sangam 5000');
  });
});

describe('speech: what people actually say', () => {
  const parse = (t: string) => parseEntries(t, CTX).items.map((i) => [i.type, i.description, i.amount / 100, i.categoryId]);
  it('reads spoken numbers', () => {
    expect(parse('twenty rupees for tea and hundred rupees for petrol')).toEqual([['expense', 'Tea', 20, 'food-tea'], ['expense', 'Petrol', 100, 'transport-petrol']]);
    expect(parse('I spent two hundred fifty rupees on lunch')[0]).toEqual(['expense', 'Lunch', 250, 'food-lunch']);
    expect(parse('one fifty for auto')[0]?.[2]).toBe(150);
  });
  it('reads "thing amount" said in a row, with no commas', () => {
    expect(parse('tea 20 rupees petrol 100 rupees lunch 120 rupees').map((r) => [r[1], r[2]])).toEqual([['Tea', 20], ['Petrol', 100], ['Lunch', 120]]);
    expect(parse('tea twenty petrol hundred').map((r) => [r[1], r[2]])).toEqual([['Tea', 20], ['Petrol', 100]]);
  });
  it('does not change sentences already in the usual form', () => {
    expect(speech('20 for tea, 100 for petrol')).toBe('20 for tea, 100 for petrol');
    expect(parse('spent 20 on tea 100 on petrol').map((r) => r[2])).toEqual([20, 100]);
  });
});

describe('bestHeard', () => {
  it('keeps the first guess unless a later one reads clearly better', () => {
    expect(bestHeard(['20 for tea', '20 for t'], CTX)).toBe('20 for tea');
    expect(bestHeard(['for tea', '20 for tea'], CTX)).toBe('20 for tea');
  });
  it('shows numbers as digits', () => {
    expect(bestHeard(['two hundred for lunch'], CTX)).toBe('200 for lunch');
  });
});
