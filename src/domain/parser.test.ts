import { CTX } from './fixtures';
import { parseEntries, splitSegments } from './parser';

const parse = (t: string, over = {}) => parseEntries(t, { ...CTX, ...over });

describe('splitSegments', () => {
  it('splits on commas, "and" and between numbers', () => {
    expect(splitSegments('20 for tea, 100 for petrol')).toEqual(['20 for tea', '100 for petrol']);
    expect(splitSegments('20 tea and 100 petrol')).toEqual(['20 tea', '100 petrol']);
    expect(splitSegments('20 tea 100 petrol 200 crackers')).toEqual(['20 tea', '100 petrol', '200 crackers']);
    expect(splitSegments('rs 20 tea rs 100 petrol')).toEqual(['rs 20 tea', 'rs 100 petrol']);
  });
});

describe('parseEntries', () => {
  it('reads the sentence from the design: three items, one new category', () => {
    const r = parse('20 rs for tea, 100 for petrol, 200 for crackers');
    expect(r.items.map((i) => [i.description, i.amount, i.categoryId])).toEqual([
      ['Tea', 2_000, 'food-tea'],
      ['Petrol', 10_000, 'transport-petrol'],
      ['Crackers', 20_000, null],
    ]);
    expect(r.items[2]!.newCategoryName).toBe('Crackers');
    expect(r.items.every((i) => i.type === 'expense' && i.accountId === 'indian')).toBe(true);
  });
  it('handles rupee symbols, commas, decimals and k', () => {
    expect(parse('₹1,200 groceries').items[0]!.amount).toBe(120_000);
    expect(parse('45.50 tea').items[0]!.amount).toBe(4_550);
    expect(parse('2k electricity').items[0]!.amount).toBe(200_000);
  });
  it('picks the account named in the sentence and removes it from the description', () => {
    const r = parse('300 lunch from hdfc, 50 snacks cash');
    expect(r.items[0]).toMatchObject({ accountId: 'hdfc', description: 'Lunch', categoryId: 'food-lunch' });
    expect(r.items[1]).toMatchObject({ accountId: 'cash', description: 'Snacks', categoryId: 'food-snacks' });
  });
  it('understands yesterday', () => {
    expect(parse('100 petrol yesterday').items[0]!.date).toBe('2026-11-20');
  });
  it('records a transfer between accounts', () => {
    const t = parse('HDFC to Indian Bank 5000').items[0]!;
    expect(t).toMatchObject({ type: 'transfer', accountId: 'hdfc', toAccountId: 'indian', amount: 500_000 });
  });
  it('records lending, repayment and money sent by family', () => {
    expect(parse('lent Ravi 500').items[0]).toMatchObject({ type: 'lend', personName: 'Ravi', amount: 50_000 });
    expect(parse('Ravi returned 200').items[0]).toMatchObject({ type: 'repayment', personName: 'Ravi', amount: 20_000 });
    expect(parse('father sent 3000').items[0]).toMatchObject({ type: 'pass_through_in', personName: 'Father', amount: 300_000 });
    expect(parse('father sent 11000 for seettu').items[0]).toMatchObject({ type: 'family_support', amount: 1_100_000 });
  });
  it('records rewards into the wallet, and seettu instalments', () => {
    expect(parse('reward 25').items[0]).toMatchObject({ type: 'reward', accountId: 'amazon' });
    expect(parse('seettu 9000').items[0]).toMatchObject({ type: 'seettu_instalment', amount: 900_000 });
  });
  it('uses words the user has taught it before the built-in list', () => {
    const r = parse('40 chai', { rules: { chai: 'food-snacks' } });
    expect(r.items[0]!.categoryId).toBe('food-snacks');
  });
  it('ignores pieces with no amount and returns nothing for empty text', () => {
    expect(parse('hello there').items).toEqual([]);
    expect(parse('20 tea, thanks').ignored).toEqual(['thanks']);
    expect(parse('').items).toEqual([]);
  });
  it('never produces a zero or negative amount', () => {
    expect(parse('0 tea').items).toEqual([]);
  });
});

describe('money taken from the Emergency fund', () => {
  it('notices "from emergency fund" and keeps it out of the description', () => {
    const r = parse('i have spent 2000 for hospital from emergency fund').items[0]!;
    expect(r).toMatchObject({ type: 'expense', amount: 200_000, fromFund: true, description: 'Hospital' });
  });
  it('accepts the other ways of saying it', () => {
    for (const s of ['2000 hospital from my emergency fund', '2000 hospital from the fund', '2000 hospital out of emergency fund', '2000 hospital emergency fund']) {
      expect(parse(s).items[0]).toMatchObject({ amount: 200_000, fromFund: true });
    }
  });
  it('does not treat other funds, or ordinary spending, as the Emergency fund', () => {
    expect(parse('5000 mutual fund').items[0]?.fromFund).toBeUndefined();
    expect(parse('2000 hospital').items[0]?.fromFund).toBeUndefined();
  });
});

describe('the categories people use in Money Manager', () => {
  const cat = (t: string): string | null | undefined => parse(t).items[0]?.categoryId;
  it('finds the right sub category for everyday words', () => {
    expect(cat('120 juice')).toBe('food-beverages');
    expect(cat('310 dinner')).toBe('food-dinner');
    expect(cat('180 salad')).toBe('food-healthy');
    expect(cat('150 taxi')).toBe('transport-taxi');
    expect(cat('300 car wash')).toBe('transport-car');
    expect(cat('2000 hospital')).toBe('health-hospital');
    expect(cat('250 medicine')).toBe('health-medicine');
    expect(cat('500 doctor')).toBe('health-doctor');
    expect(cat('900 shirt')).toBe('apparel-clothing');
    expect(cat('1200 shoes')).toBe('apparel-shoes');
    expect(cat('80 laundry')).toBe('apparel-laundry');
    expect(cat('400 kitchen')).toBe('household-kitchen');
    expect(cat('3000 furniture')).toBe('household-furniture');
    expect(cat('150 haircut')).toBe('personal-care-haircut');
    expect(cat('220 shampoo')).toBe('personal-care-products');
    expect(cat('450 movie')).toBe('entertainment-movie');
    expect(cat('450 bowling')).toBe('entertainment-activities');
    expect(cat('199 netflix')).toBe('bills-subscriptions');
  });
  it('finds the main categories that have no sub categories', () => {
    expect(cat('6500 rent')).toBe('rent');
    expect(cat('4600 emi')).toBe('emi');
    expect(cat('800 gift')).toBe('gift');
    expect(cat('2500 trip')).toBe('trip');
  });
});

describe('money sent by family for a payment', () => {
  const withFather = { people: [{ id: 'p1', name: 'Father' }] as never };
  it('keeps what the money was for', () => {
    expect(parse('father sent 2000 for pay for sangam', withFather).items[0]).toMatchObject({ type: 'pass_through_in', personName: 'Father', description: 'Sent by Father, for Sangam' });
    expect(parse('father sent 2000', withFather).items[0]).toMatchObject({ description: 'Sent by Father' });
  });
  it('knows Sangam as a category', () => {
    expect(parse('5000 sangam').items[0]).toMatchObject({ type: 'expense', categoryId: 'sangam' });
  });
  it('turns "father paid 2000" into his share of the item before it', () => {
    const r = parse('sangam 5000, father paid 2000', withFather);
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ amount: 500_000, categoryId: 'sangam', personName: 'Father', othersShare: 200_000 });
    expect(parse('lunch 100 and ravi paid 40').items[0]).toMatchObject({ amount: 10_000, personName: 'Ravi', othersShare: 4_000 });
  });
  it('does not mistake other sentences for a share', () => {
    expect(parse('paid sangam 2000').items).toHaveLength(1);
    expect(parse('paid sangam 2000').items[0]?.othersShare).toBeUndefined();
    expect(parse('sangam 1000, father paid 5000').items).toHaveLength(2); // more than the item, so it is its own entry
  });
});

describe('sums and shares said in one sentence', () => {
  const sentence = '50 for tea and 200 for dinner where person x paid 70 on that or has to send 70 in that';
  it('reads the voice example: tea 50, and dinner 200 with X owing 70', () => {
    const r = parse(sentence).items;
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ amount: 5_000, categoryId: 'food-tea' });
    expect(r[0]!.othersShare).toBeUndefined();
    expect(r[1]).toMatchObject({ amount: 20_000, categoryId: 'food-dinner', personName: 'X', othersShare: 7_000 });
  });
  it.each([
    ['200 for dinner where ravi paid 70 on that', 'Ravi', 7_000],
    ['dinner 200, ravi has to send 70', 'Ravi', 7_000],
    ['200 dinner and ravi will send 70 in that', 'Ravi', 7_000],
    ['dinner 200 ravi owes 70', 'Ravi', 7_000],
    ['300 groceries father covered 100', 'Father', 10_000],
  ])('finds the share in "%s"', (text, who, share) => {
    const item = parse(text).items[0]!;
    expect(item).toMatchObject({ personName: who, othersShare: share });
    expect(item.amount).toBeGreaterThan(share);
  });
  it('leaves ordinary sentences alone', () => {
    expect(parse('paid 250 for auto from cash').items).toHaveLength(1);
    expect(parse('paid 250 for auto from cash').items[0]!.othersShare).toBeUndefined();
    expect(parse('i paid 70 for tea').items[0]).toMatchObject({ amount: 7_000 });
    expect(parse('i paid 70 for tea').items[0]!.othersShare).toBeUndefined();
    expect(parse('father sent 2000 for sangam').items[0]).toMatchObject({ type: 'pass_through_in', amount: 200_000 });
  });
  it('ignores a share bigger than the item', () => {
    const r = parse('dinner 100 where ravi paid 500').items;
    expect(r.every((i) => i.othersShare === undefined)).toBe(true);
  });
  it('works out sums before reading the amount', () => {
    expect(parse('50+70 for tea').items[0]).toMatchObject({ amount: 12_000, categoryId: 'food-tea' });
    expect(parse('20 plus 30 tea').items[0]).toMatchObject({ amount: 5_000 });
    expect(parse('3 x 20 tea').items[0]).toMatchObject({ amount: 6_000 });
    expect(parse('20 times 3 snacks').items[0]).toMatchObject({ amount: 6_000 });
    expect(parse('200 minus 70 dinner').items[0]).toMatchObject({ amount: 13_000, categoryId: 'food-dinner' });
    expect(parse('120 divided by 4 snacks').items[0]).toMatchObject({ amount: 3_000 });
  });
  it('does not turn dates, ranges or plain lists into sums', () => {
    expect(parse('20 tea 100 petrol').items.map((i) => i.amount)).toEqual([2_000, 10_000]);
    expect(parse('tea 20, petrol 100').items.map((i) => i.amount)).toEqual([2_000, 10_000]);
    expect(parse('20-11-2026 tea 20').items[0]!.amount).toBe(2_000);
  });
});

describe('shares worded the other way round', () => {
  it.each([
    ['dinner for 300, 150 has to pay by x person', 'X'],
    ['dinner for 300 and 150 to be paid by x', 'X'],
    ['dinner 300, 150 paid by ravi', 'Ravi'],
    ['dinner 300 where 150 has to be paid by ravi', 'Ravi'],
    ["dinner 300, ravi's share 150", 'Ravi'],
    ["300 dinner ravi's share is 150", 'Ravi'],
    ['dinner 300 where 150 has to been paid by ravi', 'Ravi'],
    ['dinner 300 where 150 has to be paid by ravi', 'Ravi'],
    ['dinner 300 where 150 has been paid by ravi', 'Ravi'],
    ['dinner 300 where 150 have to been paid by ravi', 'Ravi'],
    ['dinner 300 where 150 got paid by ravi', 'Ravi'],
    ['dinner 300 and 150 will be paid by ravi', 'Ravi'],
  ])('reads "%s" as one dinner of ₹300 with %s owing ₹150', (text, who) => {
    const items = parse(text).items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ amount: 30_000, personName: who, othersShare: 15_000, categoryId: 'food-dinner' });
  });
  it('does not double count: the share is never an expense of its own', () => {
    const items = parse('dinner for 300, 150 has to pay by x person').items;
    expect(items.reduce((n, i) => n + i.amount, 0)).toBe(30_000);
  });
  it('still keeps ordinary lists apart', () => {
    expect(parse('dinner 300, tea 150').items.map((i) => i.amount)).toEqual([30_000, 15_000]);
  });
});

describe('a share worded in the middle of a sentence leaves a clean description', () => {
  it('does not leave "where" behind', () => {
    expect(parse('dinner 300 where 150 has to been paid by ravi').items[0]).toMatchObject({ description: 'Dinner', othersShare: 15_000 });
    expect(parse('200 for dinner where ravi paid 70 on that').items[0]).toMatchObject({ description: 'Dinner' });
  });
});

describe('loose and mis-heard wording of who pays', () => {
  it.each([
    'dinner 300 where 150 has to been paid by ravi',
    'dinner 300 where 150 has to be paid by ravi',
    'dinner 300, 150 need to pay by ravi',
    'dinner 300 and 150 will be paid by ravi',
    'dinner 300, 150 got paid by ravi',
  ])('reads "%s" as a ₹300 dinner with Ravi owing ₹150', (text) => {
    const items = parse(text).items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ amount: 30_000, personName: 'Ravi', othersShare: 15_000, categoryId: 'food-dinner' });
  });
});
