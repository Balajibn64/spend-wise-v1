import { accountBalances, personBalances, safeToSpend } from '../domain/ledger';
import { AppError } from './repository';
import { freshRepo, SETUP } from './testing';

async function ready() {
  const repo = freshRepo();
  await repo.setup(SETUP);
  const accounts = await repo.db.accounts.toArray();
  const id = (name: string): string => accounts.find((a) => a.name === name)!.id;
  return { repo, id, accounts };
}

describe('Repository', () => {
  it('sets up accounts, starter categories, commitments and settings', async () => {
    const { repo, accounts } = await ready();
    expect(await repo.isSetUp()).toBe(true);
    expect(accounts).toHaveLength(4);
    expect(await repo.db.categories.count()).toBeGreaterThan(10);
    expect(await repo.db.recurring.count()).toBe(2);
    const s = await repo.getSettings();
    expect(s.onboardingDone).toBe(true);
    // the first bank account the person added, not a bank chosen for them
    expect(accounts.find((a) => a.id === s.defaultAccountId)?.name).toBe('HDFC Bank');
  });

  it('moves a starting balance so the balance matches the bank without adding an entry', async () => {
    const { repo, id } = await ready();
    const before = (await repo.db.accounts.get(id('Cash')))!.openingBalance;
    await repo.adjustOpeningBalance(id('Cash'), 25_000);
    expect((await repo.db.accounts.get(id('Cash')))!.openingBalance).toBe(before + 25_000);
    expect(await repo.db.entries.count()).toBe(0);
    await expect(repo.adjustOpeningBalance('missing', 1)).rejects.toThrow(AppError);
  });

  it('saves entries and refuses invalid ones with a plain message', async () => {
    const { repo, id } = await ready();
    const [e] = await repo.addEntries([{ date: '2026-11-21', type: 'expense', amount: 2_000, accountId: id('Cash'), description: ' Tea  ' }]);
    expect(e!.description).toBe('Tea');
    await expect(repo.addEntries([{ date: '2026-11-21', type: 'expense', amount: 0, accountId: id('Cash'), description: 'x' }])).rejects.toThrow('Enter an amount above ₹0.');
    await expect(repo.addEntries([{ date: '2026-02-31', type: 'expense', amount: 100, accountId: id('Cash'), description: 'x' }])).rejects.toThrow(AppError);
    await expect(repo.addEntries([{ date: '2026-11-21', type: 'transfer', amount: 100, accountId: id('Cash'), toAccountId: id('Cash'), description: 'x' }])).rejects.toThrow('two different accounts');
    await expect(repo.addEntries([{ date: '2026-11-21', type: 'lend', amount: 100, accountId: id('Cash'), description: 'x' }])).rejects.toThrow('Choose a person.');
    expect(await repo.db.entries.count()).toBe(1);
  });

  it('is all-or-nothing when one entry in a batch is invalid', async () => {
    const { repo, id } = await ready();
    await expect(
      repo.addEntries([
        { date: '2026-11-21', type: 'expense', amount: 100, accountId: id('Cash'), description: 'ok' },
        { date: '2026-11-21', type: 'expense', amount: -5, accountId: id('Cash'), description: 'bad' },
      ]),
    ).rejects.toThrow();
    expect(await repo.db.entries.count()).toBe(0);
  });

  it('soft-deletes, restores and purges entries, and balances follow', async () => {
    const { repo, id, accounts } = await ready();
    const [e] = await repo.addEntries([{ date: '2026-11-21', type: 'expense', amount: 10_000, accountId: id('Cash'), description: 'x' }]);
    const bal = async () => accountBalances(accounts, await repo.db.entries.toArray())[id('Cash')];
    expect(await bal()).toBe(54_000);
    await repo.softDelete([e!.id]);
    expect(await bal()).toBe(64_000);
    await repo.restore([e!.id]);
    expect(await bal()).toBe(54_000);
    await repo.purge([e!.id]);
    expect(await repo.db.entries.count()).toBe(0);
  });

  it('records the seettu instalment with family support in one step (design J7)', async () => {
    const { repo, id } = await ready();
    const seettu = (await repo.db.recurring.toArray()).find((r) => r.type === 'seettu_instalment')!;
    const father = await repo.findOrCreatePerson('Father');
    const made = await repo.recordRecurringPayment({ recurringId: seettu.id, amount: 2_000_000, date: '2026-11-25', familySupport: { amount: 1_100_000, personId: father.id } });
    expect(made.map((m) => m.type)).toEqual(['family_support', 'seettu_instalment']);
    const hdfc = accountBalances(await repo.db.accounts.toArray(), await repo.db.entries.toArray())[id('HDFC Bank')];
    expect(hdfc).toBe(1_420_000 + 1_100_000 - 2_000_000);
    await expect(repo.recordRecurringPayment({ recurringId: seettu.id, amount: 100, date: '2026-11-25', familySupport: { amount: 200 } })).rejects.toThrow('Family support cannot be more');
  });

  it('keeps the person ledger and the Emergency fund consistent with safe-to-spend', async () => {
    const { repo, id } = await ready();
    const father = await repo.findOrCreatePerson('father');
    expect((await repo.findOrCreatePerson('FATHER')).id).toBe(father.id);
    await repo.addEntries([{ date: '2026-11-18', type: 'pass_through_in', amount: 300_000, accountId: id('HDFC Bank'), personId: father.id, description: 'Sangam' }]);
    await repo.setAside(300_000, '2026-11-03');
    const accounts = await repo.db.accounts.toArray();
    const entries = await repo.db.entries.toArray();
    expect(personBalances(entries)[father.id]).toBe(-300_000);
    const s = safeToSpend(accounts, entries, 0);
    expect(s.heldForOthers).toBe(300_000);
    expect(s.setAside).toBe(300_000);
    expect(s.total).toBe(1_420_000 + 300_000 + 315_000 + 64_000 - 300_000 - 300_000);
  });

  it('creates categories with one level of nesting and merges them', async () => {
    const { repo } = await ready();
    const festival = (await repo.db.categories.toArray()).find((c) => c.name === 'Festival')!;
    const crackers = await repo.createCategory('Crackers', festival.id);
    expect(crackers.parentId).toBe(festival.id);
    await expect(repo.createCategory('Deep', crackers.id)).rejects.toThrow('cannot have its own subcategories');
    expect((await repo.createCategory('crackers', festival.id)).id).toBe(crackers.id);
    const other = (await repo.db.categories.toArray()).find((c) => c.name === 'Other')!;
    await repo.mergeCategory(crackers.id, other.id);
    expect((await repo.db.categories.get(crackers.id))?.archived).toBe(true);
    await expect(repo.mergeCategory(other.id, other.id)).rejects.toThrow();
  });

  it('keeps settings valid even if stored data is damaged', async () => {
    const { repo } = await ready();
    await repo.db.settings.put({ key: 'app', value: { theme: 'neon', textScale: 9, reminders: 5, lowSafeThreshold: -1 } });
    const s = await repo.getSettings();
    expect(s.theme).toBe('system');
    expect(s.textScale).toBe(1);
    expect(s.lowSafeThreshold).toBe(100_000);
    expect(s.reminders.due).toBe(true);
  });
});

describe('starter categories', () => {
  it('gives a new phone the full list and marks it up to date', async () => {
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    expect((await repo.db.categories.toArray()).find((c) => c.id === 'apparel-shoes')).toBeDefined();
    expect(await repo.addNewStarterCategories()).toBe(0);
  });

  it('adds only what an older phone is missing, once, and never duplicates a category the user made', async () => {
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    // Make this phone look like one set up before the list grew: no new categories, an older version, and the user's own "Apparel".
    const old = new Set(['food-beverages', 'food-lunch', 'food-dinner', 'food-healthy', 'transport-taxi', 'transport-car', 'bills-subscriptions', 'rent', 'emi', 'health-hospital', 'health-medicine', 'health-doctor', 'apparel', 'apparel-clothing', 'apparel-shoes', 'apparel-laundry', 'household', 'household-kitchen', 'household-furniture', 'household-repairs', 'personal-care', 'personal-care-products', 'personal-care-haircut', 'entertainment', 'entertainment-movie', 'entertainment-activities', 'gift', 'trip']);
    await repo.db.categories.bulkDelete([...old]);
    await repo.db.categories.add({ id: 'mine', name: 'apparel', position: 99 });
    await repo.saveSettings({ categoriesVersion: 1 });
    const before = await repo.db.categories.count();

    const added = await repo.addNewStarterCategories();
    const all = await repo.db.categories.toArray();
    expect(added).toBeGreaterThan(20);
    expect(all.length).toBe(before + added);
    expect(all.filter((c) => c.name.toLowerCase() === 'apparel' && !c.parentId)).toHaveLength(1); // the user's own one is reused
    const clothing = all.find((c) => c.name === 'Clothing')!;
    expect(clothing.parentId).toBe('mine'); // so its sub categories hang under the user's category
    expect(await repo.addNewStarterCategories()).toBe(0); // nothing happens a second time
  });
});
