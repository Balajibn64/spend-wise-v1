import { accountBalances } from '../domain/ledger';
import { zipSync, strToU8 } from 'fflate';
import {
  NEW_PREFIX, applyImport, buildPlan, collectNames, detectDateOrder, guessMapping, guessRowType, normalizeName, parseAmountValue, parseCsv,
  parseDateValue, readTable, suggestMaps, tidyPath, undoImport, type ImportOptions, type Table,
} from './importer';
import { freshRepo, SETUP } from './testing';

const CSV = `Date,Account,Category,Sub-category,Description,Income/Expense,Amount
04/10/2026,Cash,Food,Tea,Tea at stall,Expense,120
04/10/2026,HDFC,Food,Groceries,"Milk, rice",Expense,640
05/10/2026,HDFC,Rent,,October rent,Expense,"6,500"
06/10/2026,HDFC,Salary,,Pay,Income,25000
31/02/2026,Cash,Food,,Bad date,Expense,50
07/10/2026,Cash,Food,,No amount,Expense,
08/10/2026,SBI,Food,,Other bank,Expense,10
09/10/2026,Cash,Fuel,,Petrol,Expense,300`;

describe('reading files', () => {
  it('parses CSV with quotes, commas inside quotes, BOM and other separators', () => {
    const rows = parseCsv('﻿a;b\n"x;1";"he said ""hi"""\n');
    expect(rows).toEqual([['a', 'b'], ['x;1', 'he said "hi"']]);
    expect(parseCsv(CSV)[2]![4]).toBe('Milk, rice');
    expect(parseCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('guesses columns from headings', () => {
    const m = guessMapping(['Date', 'Account', 'Category', 'Sub-category', 'Description', 'Income/Expense', 'Amount']);
    expect(m).toEqual({ date: 0, account: 1, category: 2, subcategory: 3, note: 4, type: 5, amount: 6 });
  });
});

describe('dates and amounts', () => {
  it('detects and parses day-first, month-first and year-first dates', () => {
    expect(detectDateOrder(['13/02/2026', '01/03/2026'])).toBe('DMY');
    expect(detectDateOrder(['02/13/2026'])).toBe('MDY');
    expect(detectDateOrder(['2026-02-13'])).toBe('YMD');
    expect(parseDateValue('04/10/2026', 'DMY')).toBe('2026-10-04');
    expect(parseDateValue('04/10/2026', 'MDY')).toBe('2026-04-10');
    expect(parseDateValue('2026-10-04', 'DMY')).toBe('2026-10-04');
    expect(parseDateValue('4 Oct 2026', 'DMY')).toBe('2026-10-04');
    expect(parseDateValue('04/10/26', 'DMY')).toBe('2026-10-04');
    expect(parseDateValue(new Date(Date.UTC(2026, 9, 4)), 'DMY')).toBe('2026-10-04');
    expect(parseDateValue(46299, 'DMY')).toBe('2026-10-04');
  });
  it('rejects impossible and unreadable dates', () => {
    expect(parseDateValue('31/02/2026', 'DMY')).toBeNull();
    expect(parseDateValue('hello', 'DMY')).toBeNull();
    expect(parseDateValue(undefined, 'DMY')).toBeNull();
  });
  it('parses amounts in many shapes', () => {
    expect(parseAmountValue('₹1,200.50')).toBe(120_050);
    expect(parseAmountValue('Rs. 640')).toBe(64_000);
    expect(parseAmountValue('(250)')).toBe(-25_000);
    expect(parseAmountValue('−75')).toBe(-7_500);
    expect(parseAmountValue('300 Dr')).toBe(-30_000);
    expect(parseAmountValue(19.99)).toBe(1_999);
    expect(parseAmountValue('abc')).toBeNull();
    expect(parseAmountValue('')).toBeNull();
  });
  it('reads row types', () => {
    expect(guessRowType('Expense')).toBe('expense');
    expect(guessRowType('Income')).toBe('income');
    expect(guessRowType('Transfer-Out')).toBe('transfer');
    expect(guessRowType('Adjust')).toBe('skip');
  });
});

async function setup() {
  const repo = freshRepo();
  await repo.setup(SETUP);
  const accounts = await repo.db.accounts.toArray();
  const categories = await repo.db.categories.toArray();
  const raw = parseCsv(CSV);
  const table: Table = { headers: raw[0]!, rows: raw.slice(1) };
  const mapping = guessMapping(table.headers);
  const found = collectNames(table, mapping);
  const maps = suggestMaps(found, accounts, categories);
  const options: ImportOptions = { mapping, dateOrder: detectDateOrder(table.rows.map((r) => r[0])), maps, defaultAccountId: accounts[1]!.id, signMeansType: false };
  return { repo, accounts, categories, table, options, found };
}

describe('import plan', () => {
  it('matches names, flags problem rows and skips unmapped accounts', async () => {
    const { accounts, table, options, found } = await setup();
    expect(found.accounts).toEqual(['Cash', 'HDFC', 'SBI']);
    expect(options.maps.accounts.HDFC).toBe(accounts.find((a) => a.name === 'HDFC Bank')!.id);
    expect(options.maps.accounts.SBI).toBeNull();
    expect(options.maps.categories['Food › Tea']).toBeTruthy();
    const plan = buildPlan(table, options, accounts, []);
    expect(plan.ready.map((r) => r.row)).toEqual([2, 3, 4, 5, 9]);
    expect(plan.problems.map((p) => [p.row, p.reason])).toEqual([[6, 'Date not recognised'], [7, 'No amount']]);
    expect(plan.skipped).toBe(1);
    expect(plan.ready[2]!.entry.amount).toBe(650_000);
  });

  it('flags rows that look like entries already saved', async () => {
    const { repo, accounts, table, options } = await setup();
    const cash = accounts.find((a) => a.name === 'Cash')!;
    await repo.addEntries([{ date: '2026-10-04', type: 'expense', amount: 12_000, accountId: cash.id, description: 'Tea at stall' }]);
    const plan = buildPlan(table, options, accounts, await repo.db.entries.toArray());
    expect(plan.duplicates.map((d) => d.row)).toEqual([2]);
    expect(plan.ready.map((d) => d.row)).not.toContain(2);
  });

  it('refuses to plan without date and amount columns', async () => {
    const { accounts, table, options } = await setup();
    expect(() => buildPlan(table, { ...options, mapping: { note: 4 } }, accounts, [])).toThrow('date and amount');
  });

  it('can read the type from the sign when there is no type column', async () => {
    const { accounts, options } = await setup();
    const t: Table = { headers: ['Date', 'Amount'], rows: [['2026-10-01', '-100'], ['2026-10-02', '500']] };
    const plan = buildPlan(t, { ...options, mapping: { date: 0, amount: 1 }, signMeansType: true }, accounts, []);
    expect(plan.ready.map((r) => r.entry.type)).toEqual(['expense', 'income']);
  });
});

describe('applying and undoing an import (decision 25)', () => {
  it('leaves every balance exactly as it was, and undo restores the starting balances', async () => {
    const { repo, accounts, table, options } = await setup();
    const before = accountBalances(accounts, []);
    const plan = buildPlan(table, options, accounts, []);
    const batch = await applyImport(repo, plan.ready, 'Money Manager.csv');
    expect(batch.entryCount).toBe(5);
    const afterAccounts = await repo.db.accounts.toArray();
    const entries = await repo.db.entries.toArray();
    expect(entries.every((e) => e.importBatchId === batch.id && e.source === 'import')).toBe(true);
    expect(accountBalances(afterAccounts, entries)).toEqual(before);
    expect(afterAccounts.map((a) => a.openingBalance)).not.toEqual(accounts.map((a) => a.openingBalance));

    await undoImport(repo, batch.id);
    expect(await repo.db.entries.count()).toBe(0);
    expect((await repo.db.accounts.toArray()).map((a) => a.openingBalance)).toEqual(accounts.map((a) => a.openingBalance));
    await expect(undoImport(repo, batch.id)).rejects.toThrow('already undone');
  });

  it('refuses an empty import', async () => {
    const { repo } = await setup();
    await expect(applyImport(repo, [], 'x.csv')).rejects.toThrow('nothing to import');
  });
});

describe('names from a real Money Manager export', () => {
  it('ignores emoji prefixes, case and spacing when matching', () => {
    expect(normalizeName(' Food')).toBe('Food');
    expect(normalizeName('\uF9E5 Apparel')).toBe('Apparel'); // CJK compatibility icon
    expect(normalizeName('\uF35C Food')).toBe('Food'); // private-use icon glyph
    expect(normalizeName('\uF9D8\uF3FC Health')).toBe('Health');
    expect(normalizeName('பெட்ரோல் செலவு')).toBe('பெட்ரோல் செலவு'); // real words are kept
    expect(normalizeName('🍔 Snacks')).toBe('Snacks');
    expect(normalizeName('  Rotation   money ')).toBe('Rotation money');
    expect(tidyPath(' Food › snacks')).toBe('Food › snacks');
  });

  it('matches existing categories and proposes new ones for the rest', async () => {
    const { accounts, categories } = await setup();
    const maps = suggestMaps({ accounts: ['Cash', 'Accounts'], categories: [' Food › snacks', ' Food › Dinner', 'Personal care', ' Rotation Money'], types: ['Expense'] }, accounts, categories);
    expect(maps.accounts.Cash).toBe(accounts.find((a) => a.name === 'Cash')!.id);
    expect(maps.accounts.Accounts).toBeNull();
    expect(maps.categories[' Food › snacks']).toBe('food-snacks');
    expect(maps.categories[' Food › Dinner']).toBe('food-dinner'); // starter categories now include the ones Money Manager uses
    expect(maps.categories['Personal care']).toBe('personal-care');
    expect(maps.categories[' Rotation Money']).toBe(`${NEW_PREFIX}Rotation Money`);
  });

  it('creates the chosen new account and categories when saving, and balances still do not move', async () => {
    const { repo, accounts, categories } = await setup();
    const t: Table = { headers: ['Date', 'Account', 'Category', 'Subcategory', 'Income/Expense', 'INR'], rows: [
      [new Date(Date.UTC(2026, 10, 22, 22, 54, 35)), 'Rotation Account', ' Food', 'Dinner', 'Expense', 250],
      [new Date(Date.UTC(2026, 10, 21)), 'Rotation Account', ' Food', 'Dinner', 'Expense', 100],
      [new Date(Date.UTC(2026, 10, 20)), 'Cash', 'Trip', 'Mysore Trip', 'Expense', 500],
    ] };
    const mapping = guessMapping(t.headers);
    const found = collectNames(t, mapping);
    const maps = suggestMaps(found, accounts, categories);
    maps.accounts['Rotation Account'] = `${NEW_PREFIX}Rotation Account`;
    const plan = buildPlan(t, { mapping, dateOrder: 'DMY', maps, defaultAccountId: accounts[0]!.id, signMeansType: false }, accounts, []);
    expect(plan.problems).toEqual([]);
    expect(plan.ready).toHaveLength(3);
    expect(plan.ready[0]!.entry.date).toBe('2026-11-22'); // the date shown in the spreadsheet, not shifted by time of day
    const batch = await applyImport(repo, plan.ready, 'mm.xlsx');
    const accs = await repo.db.accounts.toArray();
    const rotation = accs.find((a) => a.name === 'Rotation Account')!;
    expect(rotation.kind).toBe('bank');
    const entries = await repo.db.entries.toArray();
    expect(accountBalances(accs, entries)[rotation.id]).toBe(0);
    expect(accountBalances(accs, entries)[accounts.find((a) => a.name === 'Cash')!.id]).toBe(64_000);
    const cats = await repo.db.categories.toArray();
    const dinner = cats.find((c) => c.name === 'Dinner')!;
    expect(cats.find((c) => c.id === dinner.parentId)?.name).toBe('Food');
    expect(cats.filter((c) => c.name === 'Food')).toHaveLength(1); // reused, not duplicated
    expect(cats.some((c) => c.name === 'Mysore Trip')).toBe(true);
    expect(entries.filter((e) => e.categoryId === dinner.id)).toHaveLength(2);
    await undoImport(repo, batch.id);
    expect(await repo.db.entries.count()).toBe(0);
  });
});

describe('reading an .xlsx file', () => {
  /** A small spreadsheet like the ones Money Manager writes: dates as serial numbers with a time of day. */
  function makeXlsx(): File {
    const files = {
      '[Content_Types].xml': strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
      '_rels/.rels': strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      'xl/workbook.xml': strToU8('<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'),
      'xl/styles.xml': strToU8('<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="165" formatCode="dd/MM/yyyy HH:mm:ss"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'),
      'xl/worksheets/sheet1.xml': strToU8('<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>INR</t></is></c><c r="C1" t="inlineStr"><is><t>Income/Expense</t></is></c></row><row r="2"><c r="A2" s="1"><v>46348.954581412036</v></c><c r="B2"><v>120</v></c><c r="C2" t="inlineStr"><is><t>Expense</t></is></c></row></sheetData></worksheet>'),
    };
    return new File([zipSync(files)], 'Money Manager_23-11-26.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  it('reads headings, a time-of-day date and numbers without a background worker', async () => {
    const t = await readTable(makeXlsx());
    expect(t.headers).toEqual(['Date', 'INR', 'Income/Expense']);
    expect(t.rows).toHaveLength(1);
    expect(parseDateValue(t.rows[0]![0], 'DMY')).toBe('2026-11-22');
    expect(t.rows[0]![1]).toBe(120);
  });

  it('explains old .xls and unreadable files in plain words', async () => {
    await expect(readTable(new File(['x'], 'old.xls'))).rejects.toThrow('Old .xls files');
    await expect(readTable(new File(['not a zip'], 'broken.xlsx'))).rejects.toThrow('could not be read');
    await expect(readTable(new File(['x'], 'photo.png', { type: 'image/png' }))).rejects.toThrow('Choose a CSV or Excel');
  });
});
