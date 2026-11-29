import { backupFileName, createBackup, entriesToCsv, parseBackup, restoreBackup } from './backup';
import { freshRepo, SETUP } from './testing';

async function populated() {
  const repo = freshRepo();
  await repo.setup(SETUP);
  const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
  const ravi = await repo.findOrCreatePerson('Ravi');
  await repo.addEntries([
    { date: '2026-11-21', type: 'expense', amount: 2_000, accountId: cash.id, description: 'Tea' },
    { date: '2026-11-02', type: 'lend', amount: 250_000, accountId: cash.id, personId: ravi.id, description: 'Lent to Ravi' },
  ]);
  return repo;
}

describe('backup and restore', () => {
  it('round-trips everything', async () => {
    const a = await populated();
    const text = JSON.stringify(await createBackup(a));
    const b = freshRepo();
    await restoreBackup(b, parseBackup(text));
    expect(await b.db.entries.count()).toBe(2);
    expect(await b.db.accounts.count()).toBe(4);
    expect(await b.db.people.count()).toBe(1);
    expect((await b.getSettings()).onboardingDone).toBe(true);
  });

  it('replaces existing data and does not duplicate it', async () => {
    const a = await populated();
    const file = parseBackup(JSON.stringify(await createBackup(a)));
    await restoreBackup(a, file);
    expect(await a.db.entries.count()).toBe(2);
  });

  it('rejects files that are not backups, in plain words', () => {
    expect(() => parseBackup('not json')).toThrow('isn’t a Spend Wise backup');
    expect(() => parseBackup('{"app":"other"}')).toThrow('isn’t a Spend Wise backup');
    expect(() => parseBackup('[]')).toThrow('isn’t a Spend Wise backup');
    expect(() => parseBackup(JSON.stringify({ app: 'spend-wise', version: 99, data: {} }))).toThrow('newer version');
  });

  it('rejects a backup with an invalid entry or a missing reference, and leaves data untouched', async () => {
    const a = await populated();
    const file = await createBackup(a);
    const bad = JSON.parse(JSON.stringify(file));
    bad.data.entries[0].amount = -1;
    expect(() => parseBackup(JSON.stringify(bad))).toThrow();
    const dangling = JSON.parse(JSON.stringify(file));
    dangling.data.entries[1].personId = 'ghost';
    expect(() => parseBackup(JSON.stringify(dangling))).toThrow('inconsistent');
    expect(await a.db.entries.count()).toBe(2);
  });

  it('names backup files by date', () => {
    expect(backupFileName(new Date('2026-11-21T10:00:00Z'))).toBe('spend-wise-backup-2026-11-21.json');
  });

  it('carries notes through a backup and into the CSV', async () => {
    const a = await populated();
    const cash = (await a.db.accounts.toArray()).find((x) => x.name === 'Cash')!;
    await a.addEntries([{ date: '2026-11-21', type: 'expense', amount: 5_000, accountId: cash.id, description: 'Lunch', note: 'team lunch, "Anand Bhavan"' }]);
    const copy = parseBackup(JSON.stringify(await createBackup(a)));
    expect(copy.data.entries.find((e) => e.description === 'Lunch')!.note).toBe('team lunch, "Anand Bhavan"');
    const csv = entriesToCsv(await a.db.entries.toArray(), await a.db.accounts.toArray(), await a.db.categories.toArray(), await a.db.people.toArray());
    expect(csv).toContain('"team lunch, ""Anand Bhavan"""');
  });

  it('exports CSV and neutralises spreadsheet formulas', async () => {
    const a = await populated();
    const cash = (await a.db.accounts.toArray()).find((x) => x.name === 'Cash')!;
    await a.addEntries([{ date: '2026-11-22', type: 'expense', amount: 100, accountId: cash.id, description: '=HYPERLINK("http://x")' }]);
    const csv = entriesToCsv(await a.db.entries.toArray(), await a.db.accounts.toArray(), await a.db.categories.toArray(), await a.db.people.toArray());
    expect(csv.split('\n')[0]).toBe('Date,Type,Amount (₹),Account,To account,Category,Person,Description,Note');
    expect(csv).toContain("\"'=HYPERLINK(\"\"http://x\"\")\"");
    expect(csv).not.toMatch(/,=HYPERLINK/);
  });
});
