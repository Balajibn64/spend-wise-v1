import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, SETUP } from '../data/testing';
import { App } from './App';
import { AppProvider } from './app-context';

beforeAll(() => {
  window.matchMedia = window.matchMedia ?? ((q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList);
});
beforeEach(() => { window.location.hash = '/'; });
afterEach(() => { vi.useRealTimers(); });
/** Some tests depend on how far into the month it is; they run on a fixed day, so they do not change with the date. */
const onThe20th = (): void => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 10, 20, 12)); };

/** Add opens on the manual form; most of these tests type a sentence, which is the second tab. */
const openText = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(await screen.findByRole('link', { name: /add entry/i }));
  await user.click(await screen.findByRole('button', { name: 'Type or speak' }));
};

const mount = (repo = freshRepo()) => {
  render(<AppProvider repo={repo}><App /></AppProvider>);
  return repo;
};

describe('first run', () => {
  it('walks through setup and lands on Home with the right safe-to-spend', async () => {
    const user = userEvent.setup();
    const repo = mount();
    await user.click(await screen.findByRole('button', { name: /set up, 3 short steps/i }));
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument(); // no bottom bar during setup
    // Nothing is chosen for you except Cash: type the accounts you have and pick them.
    const add = async (query: string, name: RegExp): Promise<void> => { await user.type(screen.getByLabelText('Find your account'), query); await user.click(screen.getByRole('option', { name })); };
    await add('hdfc', /^HDFC Bank/);
    await add('indian ban', /^Indian Bank/);
    await add('amazon', /^Amazon Pay/);
    await user.click(screen.getByRole('button', { name: 'Next' })); // balances are their own step
    await user.type(screen.getByLabelText('HDFC Bank balance'), '14200');
    await user.type(screen.getByLabelText('Indian Bank balance'), '3150');
    await user.type(screen.getByLabelText('Cash balance'), '640');
    await user.type(screen.getByLabelText('Amazon Pay balance'), '180');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: /not now/i }));
    expect(await screen.findByText('Safe to spend')).toBeInTheDocument();
    // 14,200 + 3,150 + 640; setup no longer asks for monthly payments, Home offers to add them
    expect(screen.getByText('Add your monthly payments')).toBeInTheDocument();
    expect(await repo.db.recurring.count()).toBe(0);
    await waitFor(async () => expect((await repo.getSettings()).onboardingDone).toBe(true));
    expect(await repo.db.accounts.count()).toBe(4);
    expect(screen.getByText(/in all/)).toHaveTextContent('₹ 17,990');
  });

  it('Home offers to add monthly payments until there is one or it is dismissed', async () => {
    localStorage.removeItem('sw-hide-payments-tip');
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(screen.queryByText('Add your monthly payments')).not.toBeInTheDocument();
    localStorage.removeItem('sw-hide-payments-tip');
  });

  it('needs at least one account, and lets you add one that is not in the list', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: /set up/i }));
    await user.click(screen.getByRole('button', { name: 'Remove Cash' }));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await user.type(screen.getByLabelText('Find your account'), 'Mylapore Co-operative');
    await user.click(screen.getByRole('button', { name: /^Add Mylapore Co-operative$/ }));
    expect(screen.getByRole('button', { name: 'Remove Mylapore Co-operative' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByLabelText('Mylapore Co-operative balance')).toBeInTheDocument();
  });

  it('suggests Indian banks and payment apps as you type', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: /set up/i }));
    // before typing: a few popular ones, one tap each
    expect(screen.getByRole('option', { name: /^State Bank of India/ })).toBeInTheDocument();
    const box = screen.getByLabelText('Find your account');
    await user.type(box, 'fed');
    expect(screen.getByRole('option', { name: /^Federal Bank/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /^Canara Bank/ })).not.toBeInTheDocument();
    await user.clear(box);
    await user.type(box, 'phonepe');
    expect(screen.getByRole('option', { name: /^PhonePe Wallet/ })).toBeInTheDocument();
    expect(screen.getByText(/Google Pay, PhonePe and BHIM pay from your bank/)).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Remove PhonePe Wallet' })).toBeInTheDocument();
  });

  it('does not accept a bad opening balance', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: /set up/i }));
    await user.type(screen.getByLabelText('Find your account'), 'hdfc');
    await user.click(screen.getByRole('option', { name: /^HDFC Bank/ }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.type(screen.getByLabelText('HDFC Bank balance'), 'abc');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByText(/not a valid number/i)).toBeInTheDocument();
  });
});

describe('everyday use', () => {
  async function ready() {
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    mount(repo);
    await screen.findByText('Safe to spend');
    return repo;
  }

  it('shows the figures from the design: bank and cash separate from Amazon Pay', async () => {
    await ready();
    expect(await screen.findByText(/in all/)).toHaveTextContent('₹ 17,990');
    expect(screen.getByText('Kept separate')).toBeInTheDocument();
  });

  it('Home shows what came in and what went out this month', async () => {
    const repo = await ready();
    expect(screen.getByText('Spent')).toBeInTheDocument();
    expect(screen.getByText('Income')).toBeInTheDocument();
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    await repo.addEntries([{ date: new Date().toISOString().slice(0, 10), type: 'income', amount: 500_000, accountId: cash.id, description: 'Salary' }]);
    await waitFor(() => expect(document.querySelector('.tile.income .t-amount-lg')!.textContent).toMatch(/5,000/));
  });

  it('quick spend: preview, save, and safe-to-spend falls; undo restores it', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const safeBefore = document.querySelector('.purse .t-hero')!.textContent;
    await openText(user);
    await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), '20 rs for tea, 100 for petrol');
    expect(await screen.findByText('2 entries found')).toBeInTheDocument();
    expect(screen.getByText('Food › Tea')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save 2 entries' }));
    await screen.findByText('Saved 2 entries');
    expect(document.querySelector('.purse .t-hero')!.textContent).not.toBe(safeBefore);
    expect(await repo.db.entries.count()).toBe(2);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(0));
    await waitFor(() => expect(document.querySelector('.purse .t-hero')!.textContent).toBe(safeBefore));
  });

  it('the first balance check can set the starting balance instead of adding an unlogged entry', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    window.location.hash = '#/balance';
    await user.type(await screen.findByLabelText('Your bank shows'), '15000');
    expect(screen.getByText(/first check for this account/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /set my starting balance/i }));
    await waitFor(async () => expect(Object.keys((await repo.getSettings()).balanceChecked)).toHaveLength(1));
    const hdfc = (await repo.db.accounts.toArray()).find((a) => a.name === 'HDFC Bank')!;
    expect(hdfc.openingBalance).toBe(1_500_000);
    expect(await repo.db.entries.count()).toBe(0);
  });

  it('taps that land in the same instant save the entries once', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await openText(user);
    await user.type(await screen.findByRole('textbox'), '45 for dosa, 120 petrol');
    const save = await screen.findByRole('button', { name: /save 2 entries/i });
    act(() => { save.click(); save.click(); save.click(); });
    await waitFor(async () => expect(await repo.db.entries.count()).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 300));
    expect(await repo.db.entries.count()).toBe(2);
  });

  it('a fund that is already below zero does not stop an ordinary entry being saved', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    // damage that an older version could leave behind: money released from a fund that held nothing
    await repo.db.entries.add({ id: 'bad', date: '2026-11-01', type: 'fund_release', amount: 100_000, description: 'x', createdAt: '2026-11-01T00:00:00Z' });
    await openText(user);
    await user.type(await screen.findByRole('textbox'), '20 for tea');
    expect(await screen.findByRole('button', { name: /save 1 entry/i })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(cash).toBeDefined();
  });

  it('keeps what was typed when leaving Add, asks before discarding it, and clears it once saved', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await openText(user);
    await user.type(await screen.findByRole('textbox'), '25 for tea');
    // leave without Cancel (the app is switched, or the back button is used) and come back: the text is still there
    window.location.hash = '#/';
    await screen.findByText('Safe to spend');
    await openText(user);
    expect(await screen.findByRole('textbox')).toHaveValue('25 for tea');
    // Cancel asks first; Keep editing stays
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Leave without saving?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('textbox')).toHaveValue('25 for tea');
    // Discard leaves and forgets it
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    await openText(user);
    expect(await screen.findByRole('textbox')).toHaveValue('');
    // saving clears the draft
    await user.type(screen.getByRole('textbox'), '30 for tea');
    await user.click(await screen.findByRole('button', { name: /save 1 entry/i }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(1));
    await openText(user);
    expect(await screen.findByRole('textbox')).toHaveValue('');
  });

  it('will not save a fixed payment of ₹0 and says why', async () => {
    const user = userEvent.setup();
    await ready();
    window.location.hash = '#/commitment/new';
    await user.type(await screen.findByLabelText('Name'), 'Gym');
    const amount = screen.getByLabelText('Amount');
    await user.type(amount, '0');
    expect(await screen.findByText(/Enter an amount above ₹0/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.click(screen.getByRole('switch', { name: /amount changes every month/i }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    window.location.hash = '#/';
  });

  it('saves a copy of the current data before a restore replaces it', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    await repo.addEntries([{ date: '2026-11-21', type: 'expense', amount: 4_000, accountId: cash.id, description: 'Newer entry' }]);
    const { createBackup } = await import('../data/backup');
    const other = freshRepo();
    await other.setup({ ...SETUP, recurring: [] });
    const file = new File([JSON.stringify(await createBackup(other))], 'old.json', { type: 'application/json' });
    const saved: Blob[] = [];
    URL.createObjectURL = (b: Blob | MediaSource) => { saved.push(b as Blob); return 'blob:test'; };
    URL.revokeObjectURL = () => undefined;
    window.location.hash = '#/settings/backup';
    await user.upload(await screen.findByLabelText(/restore/i, { selector: 'input' }).catch(() => document.querySelector('input[type=file]') as HTMLInputElement), file);
    await user.click(await screen.findByRole('button', { name: 'Replace my data' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    const copy = JSON.parse(await saved[0]!.text()) as { data: { entries: { description: string }[] } };
    expect(copy.data.entries.map((e) => e.description)).toContain('Newer entry'); // the copy holds what was there before
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(0)); // and the restore then replaced it
  });

  it('adds a note to an entry, shows it on the entry and in the list, finds it by search, and can clear it', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    const [e] = await repo.addEntries([{ date: new Date().toLocaleDateString('en-CA'), type: 'expense', amount: 4_500, accountId: cash.id, description: 'Dosa' }]);
    window.location.hash = `#/entry/${e!.id}`;
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.type(screen.getByLabelText('Note (optional)'), 'paid for Anand too');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('paid for Anand too', {}, { timeout: 4000 })).toBeInTheDocument();
    expect((await repo.db.entries.get(e!.id))!.note).toBe('paid for Anand too');
    // the list marks it, and search looks inside notes
    window.location.hash = '#/entries';
    expect(await screen.findByRole('img', { name: 'Has a note' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/search/i), 'anand');
    expect(await screen.findByText('Dosa')).toBeInTheDocument();
    // clearing it removes it
    window.location.hash = `#/entry/${e!.id}`;
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.clear(screen.getByLabelText('Note (optional)'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect('note' in (await repo.db.entries.get(e!.id))!).toBe(false));
    expect(screen.queryByText('paid for Anand too')).not.toBeInTheDocument();
  });

  it('paying a due item always asks for the amount, filled in with the usual one', async () => {
    onThe20th();
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [{ name: 'Rent', defaultAmount: 650_000, amountVaries: false, dueDay: 1, accountName: 'HDFC Bank', type: 'expense' }] });
    // an overdue payment: it started before this month's due day
    const rent = (await repo.db.recurring.toArray())[0]!;
    await repo.db.recurring.update(rent.id, { activeFrom: '2000-01-01' });
    window.location.hash = '#/';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /pay rent/i }));
    const sheet = await screen.findByRole('dialog', { name: /rent/i });
    const amount = within(sheet).getByLabelText(/amount this month/i);
    expect(amount).toHaveValue('6500');
    await user.clear(amount);
    await user.type(amount, '7000');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.db.entries.toArray()).find((e) => e.recurringId === rent.id)?.amount).toBe(700_000));
    window.location.hash = '#/';
  });

  it('lists every monthly payment you entered, and Home links to the list', async () => {
    onThe20th();
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    // a payment whose due day already passed this month has nothing due now, but must still be listed
    await repo.saveRecurring({ id: 'gym', name: 'Gym', defaultAmount: 150_000, amountVaries: false, dueDay: 1, accountId: cash.id, type: 'expense', endAfterPayments: null, active: true });
    window.location.hash = '#/';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /monthly payments/i }));
    expect(await screen.findByText('All monthly payments')).toBeInTheDocument();
    expect(screen.getByText(/Gym/)).toBeInTheDocument();
    expect(screen.getByText(/due on day 1 of each month/)).toBeInTheDocument();
    window.location.hash = '#/';
  });

  it('shows overdue payments under their own heading, not under This week', async () => {
    onThe20th();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [{ name: 'Rent', defaultAmount: 650_000, amountVaries: false, dueDay: 1, accountName: 'HDFC Bank', type: 'expense' }] });
    const rent = (await repo.db.recurring.toArray())[0]!;
    await repo.db.recurring.update(rent.id, { activeFrom: '2000-01-01' });
    window.location.hash = '#/upcoming';
    mount(repo);
    expect(await screen.findByText('Overdue')).toBeInTheDocument();
    expect(screen.queryByText('This week')).not.toBeInTheDocument();
  });

  it('opens on the manual form; the category is found as you type and the entry saves with it', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await user.click(screen.getByRole('link', { name: /add entry/i }));
    expect(await screen.findByRole('button', { name: 'Manual entry' })).toHaveAttribute('aria-pressed', 'true');
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled(); // needs an amount first
    await user.type(screen.getByLabelText(/amount, in rupees/i), '45');
    await user.type(screen.getByLabelText('What for'), 'Dosa');
    await user.type(screen.getByLabelText('Category'), 'tea');
    await user.click(await screen.findByRole('option', { name: /^Tea/ }));
    // choosing a subcategory by name fills in both boxes
    expect(screen.getByLabelText('Category')).toHaveValue('Food');
    expect(screen.getByLabelText('Subcategory')).toHaveValue('Tea');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(1));
    const e = (await repo.db.entries.toArray())[0]!;
    expect(e).toMatchObject({ type: 'expense', amount: 4_500, description: 'Dosa', categoryId: 'food-tea' });
  });

  it('after a category is chosen, an optional subcategory is suggested as you type', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await user.click(screen.getByRole('link', { name: /add entry/i }));
    expect(screen.queryByLabelText('Subcategory')).not.toBeInTheDocument(); // only once there is a category
    await user.type(await screen.findByLabelText('Category'), 'food');
    await user.click(await screen.findByRole('option', { name: /^Food/ }));
    expect(screen.getByLabelText('Category')).toHaveValue('Food');
    await user.type(screen.getByLabelText('Subcategory'), 'lun');
    await user.click(await screen.findByRole('option', { name: /^Lunch/ }));
    expect(screen.getByLabelText('Subcategory')).toHaveValue('Lunch');
    // it can be left empty or cleared, which keeps the main category
    await user.click(screen.getByLabelText('Subcategory'));
    await user.click(await screen.findByRole('option', { name: 'No subcategory' }));
    expect(screen.getByLabelText('Subcategory')).toHaveValue('');
    expect(screen.getByLabelText('Category')).toHaveValue('Food');
    // a subcategory that does not exist can be added under the main one
    await user.type(screen.getByLabelText('Subcategory'), 'Biryani');
    await user.click(await screen.findByRole('button', { name: /add “biryani” under food/i }));
    await user.click(await screen.findByRole('button', { name: /^Add “Biryani” under Food$/ }));
    await waitFor(async () => expect((await repo.db.categories.toArray()).find((c) => c.name === 'Biryani')?.parentId).toBe('food'));
    expect(screen.getByLabelText('Subcategory')).toHaveValue('Biryani');
  });

  it('offers to add what was typed as a new category when none matches, under a main category if wanted', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await user.click(screen.getByRole('link', { name: /add entry/i }));
    await user.type(await screen.findByLabelText('Category'), 'Dosa Corner');
    expect(screen.queryByRole('option', { name: /dosa corner/i })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /add “dosa corner” as a new category/i }));
    await user.selectOptions(screen.getByLabelText('Put it under'), 'Under Food');
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    await waitFor(async () => expect((await repo.db.categories.toArray()).find((c) => c.name === 'Dosa Corner')?.parentId).toBe('food'));
    expect(screen.getByLabelText('Category')).toHaveValue('Food');
    expect(screen.getByLabelText('Subcategory')).toHaveValue('Dosa Corner');
  });

  it('the Accounts heading on Home opens the Accounts screen, where an account can be edited, hidden and shown again', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await user.click(await screen.findByRole('button', { name: 'Accounts' }));
    expect(await screen.findByRole('heading', { name: 'Accounts', level: 1 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Cash/ }));
    await user.click(await screen.findByRole('button', { name: 'Edit account' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    const name = within(dialog).getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Pocket cash');
    const bal = within(dialog).getByLabelText('Balance today');
    await user.clear(bal);
    await user.type(bal, '1000');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.db.accounts.toArray()).find((a) => a.name === 'Pocket cash')?.openingBalance).toBeDefined());
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Pocket cash')!;
    expect((await import('../domain/ledger')).accountBalances(await repo.db.accounts.toArray(), await repo.db.entries.toArray())[cash.id]).toBe(100_000);
    expect(await repo.db.entries.count()).toBe(0); // no entry was added for the balance change
    // hide it, then show it again from Accounts
    await user.click(await screen.findByRole('button', { name: 'Edit account' }));
    await user.click(await screen.findByRole('button', { name: 'Hide this account' }));
    await user.click(await screen.findByRole('button', { name: 'Hide it' }));
    await user.click(await screen.findByRole('button', { name: 'Show Pocket cash again' }));
    await waitFor(async () => expect((await repo.db.accounts.get(cash.id))!.archived).toBe(false));
  });

  it('Insights follows the pay cycle by default and can switch to calendar months; income is a tile and Saved is its own row', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 1, 12)); // 1 December, the day after the salary
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    await repo.addEntries([
      { date: '2026-11-29', type: 'expense', amount: 20_000, accountId: cash.id, description: 'Groceries' },
      { date: '2026-11-30', type: 'income', amount: 5_000_000, accountId: cash.id, description: 'Salary', isSalary: true },
      { date: '2026-12-01', type: 'expense', amount: 10_000, accountId: cash.id, description: 'Tea' },
    ]);
    window.location.hash = '#/insights';
    mount(repo);
    const tile = (cls: string) => document.querySelector(`.tile.${cls} .t-amount-lg`)!.textContent;
    await screen.findByText('Where it went');
    expect(screen.getByText('December')).toBeInTheDocument(); // the cycle that began on 30 November
    expect(screen.getByLabelText('Dates covered')).toHaveTextContent('since 30 Nov');
    expect(document.querySelector('.month-nav .mp small')!.textContent).toBe('Pay cycle'); // says which way months are counted
    expect(tile('income')).toMatch(/50,000/);
    expect(tile('spent')).toMatch(/100/);
    expect(document.querySelector('.tile.saved')).toBeNull();
    expect(screen.getByText('Saved')).toBeInTheDocument();
    // calendar months: December alone has no income; November has the salary and the groceries
    await user.click(screen.getByRole('button', { name: /change how months are counted/i }));
    await user.click(await screen.findByRole('radio', { name: /calendar month/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); // one tap chose it and closed the sheet
    await waitFor(() => expect(document.querySelector('.month-nav .mp small')!.textContent).toBe('Calendar month'));
    await waitFor(() => expect(tile('income')).toMatch(/^₹\s0$/));
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(tile('income')).toMatch(/50,000/));
    expect(tile('spent')).toMatch(/200/);
    expect((await repo.getSettings()).monthView).toBe('calendar');
  });

  it('marking an income entry as salary is kept, and can be turned off again', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    const [inc] = await repo.addEntries([{ date: '2026-11-21', type: 'income', amount: 5_000_000, accountId: cash.id, description: 'Pay' }]);
    window.location.hash = `#/entry/${inc!.id}`;
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('switch', { name: 'This is my salary' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.db.entries.get(inc!.id))!.isSalary).toBe(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('switch', { name: 'This is my salary' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect('isSalary' in (await repo.db.entries.get(inc!.id))!).toBe(false));
  });

  it('an income typed or spoken as "salary" is marked as the salary that starts a pay cycle', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    await openText(user);
    await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), 'got salary 50000');
    await user.click(await screen.findByRole('button', { name: /save 1 entry/i }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(1));
    expect((await repo.db.entries.toArray())[0]).toMatchObject({ type: 'income', amount: 5_000_000, isSalary: true });
  });

  it('Home says under the month whether it is a pay cycle or a calendar month', async () => {
    const repo = await ready();
    expect(document.querySelector('.month-pill .mp small')!.textContent).toBe('Calendar month'); // no salary marked yet
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    await repo.addEntries([{ date: new Date().toLocaleDateString('en-CA'), type: 'income', amount: 5_000_000, accountId: cash.id, description: 'Salary', isSalary: true }]);
    await waitFor(() => expect(document.querySelector('.month-pill .mp small')!.textContent).toBe('Pay cycle'));
  });

  it('tapping the month on Home opens a sheet; one tap on a choice switches how months are counted and closes it', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    expect((await repo.getSettings()).monthView).toBe('cycle');
    await user.click(document.querySelector('.month-pill') as HTMLElement);
    const sheet = await screen.findByRole('dialog', { name: /how months are counted/i });
    expect(within(sheet).getByText(/No salary is marked yet/i)).toBeInTheDocument(); // says why it is still counting by the calendar
    expect(within(sheet).getByRole('radio', { name: /pay cycle/i })).toHaveAttribute('aria-checked', 'true');
    await user.click(within(sheet).getByRole('radio', { name: /calendar month/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(async () => expect((await repo.getSettings()).monthView).toBe('calendar'));
  });

  it('the same sheet opens from Entries, and closing it without choosing changes nothing', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    window.location.hash = '#/entries';
    await screen.findByRole('heading', { name: 'Entries' });
    await user.click(await screen.findByRole('button', { name: /change how months are counted/i }));
    await screen.findByRole('dialog', { name: /how months are counted/i });
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((await repo.getSettings()).monthView).toBe('cycle');
  });

  it('Insights shows the pie first, with Pie before Bars, and Bars one tap away', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    await repo.addEntries([{ date: new Date().toLocaleDateString('en-CA'), type: 'expense', amount: 5_000, accountId: cash.id, description: 'Tea', categoryId: 'food-tea' }]);
    window.location.hash = '#/insights';
    await screen.findByText('Where it went');
    const [first, second] = [...screen.getByRole('group', { name: 'Chart style' }).querySelectorAll('button')].map((b) => b.textContent);
    expect([first, second]).toEqual(['Pie', 'Bars']);
    expect(document.querySelector('.donut')).not.toBeNull(); // the pie is what opens
    await user.click(screen.getByRole('button', { name: 'Bars' }));
    expect(document.querySelector('.donut')).toBeNull();
    expect(document.querySelector('.cat-row')).not.toBeNull();
  });

  it('the calculator opened from the manual form is drawn over the whole screen, not inside the scrolling page', async () => {
    const user = userEvent.setup();
    await ready();
    await user.click(screen.getByRole('link', { name: /add entry/i }));
    await user.click(await screen.findByRole('button', { name: 'Calculator' }));
    const sheet = await screen.findByRole('dialog', { name: 'Calculator' });
    expect(sheet.parentElement).toHaveClass('app'); // a direct child of the app frame, so it sits at the bottom of the screen
    await user.click(within(sheet).getByRole('button', { name: '5' }));
    await user.click(within(sheet).getByRole('button', { name: '0' }));
    await user.click(within(sheet).getByRole('button', { name: /^Use/ }));
    expect(screen.getByLabelText(/amount, in rupees/i)).toHaveValue('50');
  });

  it('the pie folds all but six categories into one slice, and still says how many categories there are', async () => {
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    const today = new Date().toLocaleDateString('en-CA');
    const ids = ['food', 'transport', 'bills', 'rent', 'health', 'apparel', 'household', 'festival'];
    await repo.addEntries(ids.map((c, i) => ({ date: today, type: 'expense' as const, amount: (10 - i) * 10_000, accountId: cash.id, categoryId: c, description: c })));
    window.location.hash = '#/insights';
    await screen.findByText('Where it went');
    expect(document.querySelectorAll('.slice')).toHaveLength(7); // six named slices and "Everything else"
    expect(screen.getByText('Everything else')).toBeInTheDocument();
    expect(document.querySelector('.donut-mid')!.textContent).toContain('8 categories');
  });

  it('a swipe on a main screen moves to the next or previous one, and not where it should not', async () => {
    await ready();
    const app = document.querySelector('.app')!;
    const swipe = (from: number, to: number, target: Element = app, dy = 0): void => {
      fireEvent.touchStart(target, { touches: [{ clientX: from, clientY: 300 }] });
      fireEvent.touchEnd(target, { changedTouches: [{ clientX: to, clientY: 300 + dy }] });
    };
    await waitFor(() => { swipe(300, 120); expect(window.location.hash).toBe('#/entries'); }); // left: next (retried until the screen is listening)
    await screen.findByRole('heading', { name: 'Entries' });
    expect(window.location.hash).toBe('#/entries');
    swipe(300, 120, app, 150); // mostly downward: not a swipe
    expect(window.location.hash).toBe('#/entries');
    swipe(300, 270); // too short
    expect(window.location.hash).toBe('#/entries');
    swipe(120, 300); // right: back to the previous one
    await screen.findByRole('heading', { name: 'Home' });
    expect(window.location.hash).toMatch(/^#?\/?$|^#\/$/);
    swipe(120, 300); // already the first tab: nowhere to go
    expect(window.location.hash).not.toBe('#/people');
    // a search box is left alone
    window.location.hash = '#/entries';
    const box = await screen.findByPlaceholderText('Search entries');
    swipe(300, 120, box);
    expect(window.location.hash).toBe('#/entries');
  });

  it('a swipe does nothing on Add or while a sheet is open', async () => {
    const user = userEvent.setup();
    await ready();
    const app = document.querySelector('.app')!;
    const swipe = (from: number, to: number): void => { fireEvent.touchStart(app, { touches: [{ clientX: from, clientY: 300 }] }); fireEvent.touchEnd(app, { changedTouches: [{ clientX: to, clientY: 300 }] }); };
    await user.click(screen.getByRole('link', { name: /add entry/i }));
    await screen.findByRole('button', { name: 'Manual entry' });
    swipe(300, 120);
    expect(window.location.hash).toBe('#/add');
  });

  it('the Accounts screen shows the bank total with the fund, then without it, then with cash, and the whole balance of each account', async () => {
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    const hdfc = (await repo.db.accounts.toArray()).find((a) => a.name === 'HDFC Bank')!;
    await repo.saveSettings({ fundAccountId: hdfc.id });
    await repo.setAside(500_000, '2026-11-01');
    window.location.hash = '#/accounts';
    mount(repo);
    const card = await screen.findByLabelText('Balance of your accounts');
    const line = (label: string) => [...card.querySelectorAll('.line')].find((l) => l.querySelector('dt')!.textContent!.startsWith(label))!.querySelector('dd')!.textContent!;
    // HDFC 14,200 + Indian Bank 3,150 = 17,350 as the banks show it, the 5,000 fund inside HDFC; cash is 640
    expect(line('In bank accounts')).toMatch(/17,350/);
    expect(line('Emergency fund')).toMatch(/5,000/);
    expect(line('Free in bank accounts')).toMatch(/12,350/);
    expect(line('Cash in hand')).toMatch(/640/);
    expect(line('Free to spend from')).toMatch(/12,990/);
    // the account list shows what the bank shows, and says how much of it is the fund
    const row = screen.getByRole('button', { name: /^HDFC Bank, / });
    expect(row).toHaveTextContent(/14,200/);
    expect(row).toHaveTextContent(/5,000 of this is your Emergency fund/);
  });

  it('the Spent and Income tiles open the entries behind them, with the same breakdown as Insights, and a slice narrows the list', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const cash = (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!;
    const today = new Date().toLocaleDateString('en-CA');
    await repo.addEntries([
      { date: today, type: 'expense', amount: 4_000, accountId: cash.id, categoryId: 'food-tea', description: 'Tea' },
      { date: today, type: 'expense', amount: 10_000, accountId: cash.id, categoryId: 'transport-petrol', description: 'Petrol' },
      { date: today, type: 'income', amount: 5_000_000, accountId: cash.id, description: 'Salary', isSalary: true },
      { date: today, type: 'income', amount: 300_000, accountId: cash.id, description: 'Interest' },
    ]);
    // Spent
    await user.click(await screen.findByRole('button', { name: /see what was spent/i }));
    expect(await screen.findByRole('heading', { name: 'Spent', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Tea')).toBeInTheDocument();
    expect(screen.getByText('Petrol')).toBeInTheDocument();
    expect(document.querySelector('.donut')).not.toBeNull(); // the Insights ring
    await user.click(screen.getByRole('button', { name: /^Food/ })); // its legend row selects the slice
    await user.click(await screen.findByRole('button', { name: /show only food/i }));
    expect(screen.queryByText('Petrol')).not.toBeInTheDocument();
    expect(screen.getByText('Tea')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /showing only food/i }));
    expect(await screen.findByText('Petrol')).toBeInTheDocument();
    // Income
    window.location.hash = '#/';
    await user.click(await screen.findByRole('button', { name: /see what came in/i }));
    expect(await screen.findByRole('heading', { name: 'Income', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText('Salary').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Interest').length).toBeGreaterThan(0);
    expect(screen.queryByText('Tea')).not.toBeInTheDocument(); // spending is not income
    await user.click(screen.getAllByRole('button', { name: /^Interest/ })[0]!); // the legend row comes before the entries
    await user.click(await screen.findByRole('button', { name: /show only interest/i }));
    expect(screen.queryByText('Salary', { selector: '.title' })).not.toBeInTheDocument();
  });

  it('the Spent and Income screen has the tab-style top bar: title, month arrows, and both tiles to switch between', async () => {
    const user = userEvent.setup();
    await ready();
    window.location.hash = '#/income/2000-01-01_9999-12-31';
    expect(await screen.findByRole('heading', { name: 'Income', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /change how months are counted/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show what came in/i })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /show what was spent/i }));
    expect(await screen.findByRole('heading', { name: 'Spent', level: 1 })).toBeInTheDocument();
    expect(window.location.hash).toMatch(/^#\/spent\//);
  });

  it('the tiles on Insights open the same views for the period being looked at', async () => {
    const user = userEvent.setup();
    await ready();
    window.location.hash = '#/insights';
    await screen.findByText('Where it went');
    await user.click(await screen.findByRole('button', { name: /see what came in/i }));
    expect(await screen.findByRole('heading', { name: 'Income', level: 1 })).toBeInTheDocument();
    expect(window.location.hash).toMatch(/^#\/income\/\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/);
  });

  it('asks about a category it does not know', async () => {
    const user = userEvent.setup();
    await ready();
    await openText(user);
    await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), '200 for crackers');
    await user.click(await screen.findByRole('button', { name: 'New category' }));
    const dialog = await screen.findByRole('dialog', { name: /new category/i });
    expect(within(dialog).getByText(/doesn’t match any category/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Create category' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // the description and the new category chip
    expect(screen.getAllByText('Crackers')).toHaveLength(2);
  });

  it('hides the Speak button when the browser has no speech recognition', async () => {
    const user = userEvent.setup();
    await ready();
    await openText(user);
    await screen.findByRole('textbox', { name: /what did you spend/i });
    expect(screen.queryByRole('button', { name: /^speak$/i })).not.toBeInTheDocument();
  });

  it('says why voice failed, and lets you try again', async () => {
    class Fake {
      static starts = 0;
      lang = ''; interimResults = false; continuous = false;
      onresult: unknown = null; onend: (() => void) | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      start(): void { Fake.starts += 1; setTimeout(() => this.onerror?.({ error: 'network' }), 0); }
      stop(): void { /* nothing */ } abort(): void { /* nothing */ }
    }
    (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = Fake;
    try {
      const user = userEvent.setup();
      await ready();
      await openText(user);
      await user.click(await screen.findByRole('button', { name: /^speak$/i }));
      expect(await screen.findByText(/needs an internet connection/i)).toBeInTheDocument();
      const before = Fake.starts;
      await user.click(screen.getByRole('button', { name: 'Try again' }));
      await waitFor(() => expect(Fake.starts).toBeGreaterThan(before));
    } finally {
      delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    }
  });

  it('shows a plain message instead of crashing when something is refused', async () => {
    const user = userEvent.setup();
    await ready();
    await openText(user);
    await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), 'lent 500');
    await user.click(await screen.findByRole('button', { name: 'Save 1 entry' }));
    expect(await screen.findByText(/say who it is for/i)).toBeInTheDocument();
  });

  it('has a labelled main navigation with the current page marked', async () => {
    await ready();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('Money a family member sent for a payment', () => {
  it('offers to use it when the payment is made, and only the rest counts as spending', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [{ name: 'Sangam', defaultAmount: 500_000, amountVaries: true, dueDay: new Date().getDate(), accountName: 'HDFC Bank', type: 'expense' as const, categoryName: 'Sangam' }] });
    const hdfc = (await repo.db.accounts.toArray()).find((x) => x.name === 'HDFC Bank')!;
    const father = await repo.findOrCreatePerson('Father');
    await repo.addEntries([{ date: '2026-11-01', type: 'pass_through_in', amount: 200_000, accountId: hdfc.id, personId: father.id, description: 'Sent by Father, for Sangam' }]);
    window.location.hash = '/upcoming';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Pay Sangam' }));
    const sheet = await screen.findByRole('dialog', { name: /sangam/i });
    expect(within(sheet).getByRole('switch', { name: /money father sent/i })).toBeChecked();
    expect(within(sheet).getByText(/Use the ₹\s2,000 Father sent/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.db.entries.toArray()).some((e) => e.type === 'expense')).toBe(true));
    const spent = (await repo.db.entries.toArray()).find((e) => e.type === 'expense')!;
    expect(spent).toMatchObject({ amount: 500_000, personId: father.id, othersShare: 200_000 });
    // Father's money is used up, and only ₹3,000 is the user's own spending.
    const { personBalances, spendingOf } = await import('../domain/ledger');
    expect(personBalances(await repo.db.entries.toArray())[father.id] ?? 0).toBe(0);
    expect(spendingOf(spent)).toBe(300_000);
  });
});

describe('The numbers on screen add up', () => {
  const amountOf = (text: string | null | undefined): number => Number((text ?? '').replace('−', '-').replace(/[^\d.-]/g, ''));

  it('Home lines add up to safe to spend, and the account list adds up to its total, with the fund in HDFC', async () => {
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [{ name: 'Sangam', defaultAmount: 500_000, amountVaries: true, dueDay: new Date().getDate(), accountName: 'HDFC Bank', type: 'expense' as const }] });
    const hdfc = (await repo.db.accounts.toArray()).find((a) => a.name === 'HDFC Bank')!;
    const father = await repo.findOrCreatePerson('Father');
    await repo.saveSettings({ fundAccountId: hdfc.id });
    await repo.setAside(500_000, '2026-11-01');
    await repo.addEntries([
      { date: '2026-11-02', type: 'pass_through_in', amount: 200_000, accountId: hdfc.id, personId: father.id, description: 'Sent by Father' },
      { date: '2026-11-03', type: 'expense', amount: 12_000, accountId: (await repo.db.accounts.toArray()).find((a) => a.name === 'Cash')!.id, description: 'Tea' },
    ]);
    mount(repo);
    const card = await screen.findByRole('region', { name: 'Safe to spend' });
    const total = amountOf(card.querySelector('.t-hero')?.textContent);
    const lines = [...card.querySelectorAll('.wk')].map((l) => ({ label: l.querySelector('span')!.textContent!, value: amountOf(l.querySelector('b')!.textContent) }));
    expect(lines.map((l) => l.label)).toEqual(['Bank and cash', 'Still to pay this month', 'Held for others']); // no separate fund line: it is already out of the first one
    expect(lines.reduce((n, l) => n + l.value, 0)).toBe(total);
    // bank and cash 17,990 + 2,000 held - 120 tea = 19,870 in the accounts, 5,000 of it the fund
    expect(lines[0]!.value).toBe(14_870);
    // The rows in the Accounts list add up to the same "in all" figure the heading shows.
    const sect = screen.getByRole('heading', { name: 'Accounts' }).closest('.sect-h')!.parentElement!;
    const rows = [...sect.querySelectorAll('.arow .num')].map((n) => amountOf(n.textContent));
    const inAll = amountOf(sect.querySelector('.sect-h .link')?.textContent);
    expect(inAll).toBe(14_870);
    expect(rows.filter((_, i) => i < 3).reduce((n, v) => n + v, 0)).toBe(inAll); // HDFC, Indian Bank, Cash
  });
});

describe('Calculator and spoken shares', () => {
  it('adds up an amount typed as a sum and shows the answer', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/fund';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Add money' }));
    const dialog = await screen.findByRole('dialog', { name: /add to the fund/i });
    await user.type(within(dialog).getByRole('textbox'), '1000+500*2');
    expect(within(dialog).getByText('= ₹ 2,000')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.db.entries.toArray())[0]).toMatchObject({ type: 'set_aside', amount: 200_000 }));
  });

  it('has a calculator keypad that fills the box with its answer', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/fund';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Add money' }));
    const dialog = await screen.findByRole('dialog', { name: /add to the fund/i });
    await user.click(within(dialog).getByRole('button', { name: 'Calculator' }));
    const calc = await screen.findByRole('dialog', { name: 'Calculator' });
    for (const k of ['5', '0', 'Plus', '7', '0']) await user.click(within(calc).getByRole('button', { name: k }));
    expect(within(calc).getByText('= ₹ 120')).toBeInTheDocument();
    await user.click(within(calc).getByRole('button', { name: 'Use ₹\u202F120' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Calculator' })).not.toBeInTheDocument());
    expect(within(dialog).getByRole('textbox')).toHaveValue('120');
  });

  it('saves the voice example: dinner of ₹200 where X owes ₹70 leaves ₹130 as spending', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/add';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Type or speak' }));
    await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), '50 for tea and 200 for dinner where person x paid 70 on that or has to send 70 in that');
    expect(await screen.findByText('X’s share ₹ 70')).toBeInTheDocument();
    expect(screen.getByText('Your part ₹ 130')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Save 2 entries' }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(2));
    const { personBalances, summarize } = await import('../domain/ledger');
    const { monthRange } = await import('../domain/dates');
    const all = await repo.db.entries.toArray();
    const x = (await repo.db.people.toArray()).find((p) => p.name === 'X')!;
    expect(personBalances(all)[x.id]).toBe(7_000); // X owes ₹70
    const now = new Date(); const range = monthRange(now.getFullYear(), now.getMonth() + 1);
    expect(summarize(all, range.from, range.to).spent).toBe(5_000 + 13_000);
  });
});

describe('Changing what was found while adding', () => {
  const start = async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/add';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Type or speak' }));
    const box = await screen.findByRole('textbox', { name: /what did you spend/i });
    return { user, repo, box };
  };

  it('opens an entry to change it, shows the change, and saves the changed value', async () => {
    const { user, repo, box } = await start();
    await user.type(box, 'tea 20, petrol 100');
    await user.click(await screen.findByRole('button', { name: 'Edit Tea' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit this entry' });
    const amount = within(dialog).getByLabelText('Amount, in rupees');
    await user.clear(amount); await user.type(amount, '25');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    const card = (await screen.findByRole('button', { name: 'Edit Tea' }));
    expect(card).toHaveTextContent('− ₹25');
    expect(card).toHaveTextContent('Edited');
    await user.click(screen.getByRole('button', { name: 'Save 2 entries' }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(2));
    expect((await repo.db.entries.toArray()).map((e) => e.amount).sort((x, y) => x - y)).toEqual([2_500, 10_000]);
  });

  it('keeps a change while more is typed after it', async () => {
    const { user, box } = await start();
    await user.type(box, 'tea 20');
    await user.click(await screen.findByRole('button', { name: 'Edit Tea' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit this entry' });
    const amount = within(dialog).getByLabelText('Amount, in rupees');
    await user.clear(amount); await user.type(amount, '25');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Edited');
    await user.type(box, ', lunch 120');
    expect(await screen.findByRole('button', { name: 'Edit Lunch' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Tea' })).toHaveTextContent('− ₹25'); // still the changed amount
  });

  it('takes an entry off the list, saves only the rest, and can bring it back', async () => {
    const { user, repo, box } = await start();
    await user.type(box, 'tea 20, petrol 100');
    await user.click(await screen.findByRole('button', { name: 'Edit Petrol' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Edit this entry' })).getByRole('button', { name: 'Remove from this list' }));
    expect(await screen.findByText('1 entry found')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Petrol' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bring back' }));
    expect(await screen.findByText('2 entries found')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit Petrol' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Edit this entry' })).getByRole('button', { name: 'Remove from this list' }));
    await user.click(screen.getByRole('button', { name: 'Save 1 entry' }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(1));
    expect((await repo.db.entries.toArray())[0]).toMatchObject({ amount: 2_000, description: 'Tea' });
  });

  it('changes who pays part, and shows their share and yours', async () => {
    const { user, repo, box } = await start();
    await user.type(box, 'dinner 300');
    await user.click(await screen.findByRole('button', { name: 'Edit Dinner' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit this entry' });
    await user.click(within(dialog).getByRole('switch', { name: /someone else paid part/i }));
    await user.type(within(dialog).getByLabelText('Who'), 'Ravi');
    await user.type(within(dialog).getByLabelText('Their share'), '100');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Ravi’s share ₹ 100')).toBeInTheDocument();
    expect(screen.getByText('Your part ₹ 200')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save 1 entry' }));
    await waitFor(async () => expect((await repo.db.entries.toArray())[0]).toMatchObject({ amount: 30_000, othersShare: 10_000 }));
  });
});

describe('Import', () => {
  it('walks through the steps with a CSV and shows each name beside its match', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/import';
    mount(repo);
    const csv = ['Date,Account,Category,Amount,Income/Expense', '23/11/2026,Indian Bank,Food,-120,Expense', '22/11/2026,Rotation Account,Food,-300,Expense'].join('\n');
    const input = (await screen.findByRole('button', { name: 'Choose a file' })).parentElement!.querySelector('input[type=file]') as HTMLInputElement;
    await user.upload(input, new File([csv], 'export.csv', { type: 'text/csv' }));
    expect(await screen.findByRole('heading', { name: 'Match your columns' })).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Match names' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Indian Bank' })).toBeInTheDocument();
    expect(screen.getAllByText('Matched').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Skipped').length).toBeGreaterThan(0); // "Rotation Account" has no match yet
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Check and import' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Import 1 entry$/ }));
    expect(await screen.findByRole('heading', { name: '1 entries imported' })).toBeInTheDocument();
  });
});

describe('Emergency fund', () => {
  it('records money used from the fund as spending and lowers the fund', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    await repo.setAside(300_000, '2026-11-01');
    window.location.hash = '/fund';
    mount(repo);
    await screen.findByText('Emergency fund');
    expect(screen.getByRole('button', { name: 'Take money out' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Take money out' }));
    const dialog = await screen.findByRole('dialog', { name: /take money out/i });
    const [amountBox, whatBox] = within(dialog).getAllByRole('textbox');
    await user.type(amountBox!, '1000');
    await user.type(whatBox!, 'Hospital');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Recorded as spent from the fund');
    const all = await repo.db.entries.toArray();
    expect(all.map((e) => e.type).sort()).toEqual(['expense', 'fund_release', 'set_aside']);
    expect(all.find((e) => e.type === 'expense')).toMatchObject({ amount: 100_000, description: 'Hospital' });
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect(await repo.db.entries.count()).toBe(1));
  });

  it('can move money back to spendable without recording any spending, and refuses more than the fund holds', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    await repo.setAside(300_000, '2026-11-01');
    window.location.hash = '/fund';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Take money out' }));
    const dialog = await screen.findByRole('dialog', { name: /take money out/i });
    await user.click(within(dialog).getByRole('radio', { name: /move back to spendable/i }));
    await user.type(within(dialog).getByRole('textbox'), '5000');
    expect(within(dialog).getByText(/more than the fund holds/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.clear(within(dialog).getByRole('textbox'));
    await user.type(within(dialog).getByRole('textbox'), '500');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Moved back to spendable');
    expect((await repo.db.entries.toArray()).map((e) => e.type).sort()).toEqual(['fund_release', 'set_aside']);
  });

  it('disables Take money out when the fund is empty', async () => {
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/fund';
    mount(repo);
    expect(await screen.findByRole('button', { name: 'Take money out' })).toBeDisabled();
  });

  it('lets you choose the account the fund is kept in, and edit the goal', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    window.location.hash = '/fund';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /kept in/i }));
    const where = await screen.findByRole('dialog', { name: /where is the fund kept/i });
    expect(within(where).queryByRole('radio', { name: /amazon pay/i })).not.toBeInTheDocument(); // the wallet is not a place to keep it
    await user.click(within(where).getByRole('radio', { name: /hdfc bank/i }));
    await waitFor(async () => expect((await repo.getSettings()).fundAccountId).toBe((await repo.db.accounts.toArray()).find((a) => a.name === 'HDFC Bank')!.id));
    expect(await screen.findByText(/HDFC Bank holds ₹\s14,200/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /goal/i }));
    const goal = await screen.findByRole('dialog', { name: /fund goal/i });
    const [goalBox, monthlyBox] = within(goal).getAllByRole('textbox');
    await user.clear(goalBox!); await user.type(goalBox!, '25000');
    await user.clear(monthlyBox!); await user.type(monthlyBox!, '2500');
    await user.click(within(goal).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.getSettings()).toMatchObject({ fundTarget: 2_500_000, monthlySavingTarget: 250_000 }));
  });

  it('can move money into the fund account while adding it to the fund', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    await repo.setup({ ...SETUP, recurring: [] });
    const accounts = await repo.db.accounts.toArray();
    const hdfc = accounts.find((a) => a.name === 'HDFC Bank')!;
    const indian = accounts.find((a) => a.name === 'Indian Bank')!;
    await repo.saveSettings({ fundAccountId: hdfc.id });
    window.location.hash = '/fund';
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Add money' }));
    const dialog = await screen.findByRole('dialog', { name: /add to the fund/i });
    await user.type(within(dialog).getByRole('textbox'), '2000');
    await user.selectOptions(within(dialog).getByRole('combobox'), indian.id);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText(/Moved to HDFC Bank and added to the fund/);
    const all = await repo.db.entries.toArray();
    expect(all.map((e) => e.type).sort()).toEqual(['set_aside', 'transfer']);
    expect(all.find((e) => e.type === 'transfer')).toMatchObject({ amount: 200_000, accountId: indian.id, toAccountId: hdfc.id });
  });

  describe('when the fund account holds part of the money', () => {
    const start = async (): Promise<{ repo: ReturnType<typeof freshRepo>; user: ReturnType<typeof userEvent.setup> }> => {
      const user = userEvent.setup();
      const repo = freshRepo();
      await repo.setup({ ...SETUP, recurring: [] });
      const hdfc = (await repo.db.accounts.toArray()).find((a) => a.name === 'HDFC Bank')!;
      await repo.saveSettings({ fundAccountId: hdfc.id });
      await repo.setAside(500_000, '2026-11-01');
      window.location.hash = '/accounts';
      mount(repo);
      return { repo, user };
    };
    const transfer = async (user: ReturnType<typeof userEvent.setup>, amount: string): Promise<void> => {
      await user.click(await screen.findByRole('button', { name: 'Transfer' }));
      const sheet = await screen.findByRole('dialog', { name: 'Transfer' });
      await user.type(within(sheet).getByRole('textbox'), amount);
      await user.click(within(sheet).getByRole('button', { name: 'Save transfer' }));
    };

    it('lists the account with its whole balance and the fund noted, and shows the fund and free parts on its own page', async () => {
      const { repo, user } = await start();
      expect(await screen.findByText('₹ 5,000 of this is your Emergency fund')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'HDFC Bank, ₹\u202F14,200' }));
      expect(await screen.findByText('Free to use')).toBeInTheDocument();
      expect(screen.getByText('Emergency fund')).toBeInTheDocument();
      const hdfc = (await repo.db.accounts.toArray()).find((x) => x.name === 'HDFC Bank')!;
      expect(window.location.hash).toBe(`#/account/${hdfc.id}`);
    });

    it('asks before a payment dips into the fund, and can take the used part out of the fund', async () => {
      const { repo, user } = await start();
      await transfer(user, '10000'); // 14,200 - 10,000 = 4,200, which is ₹800 under the fund
      const ask = await screen.findByRole('dialog', { name: /dips into your fund/i });
      await user.click(within(ask).getByRole('button', { name: /take ₹\s800 out of the fund/i }));
      await waitFor(async () => expect((await repo.db.entries.toArray()).map((e) => e.type).sort()).toEqual(['fund_release', 'set_aside', 'transfer']));
      expect((await repo.db.entries.toArray()).find((e) => e.type === 'fund_release')).toMatchObject({ amount: 80_000 });
    });

    it('saves nothing when you cancel, and does not ask when the fund stays covered', async () => {
      const { repo, user } = await start();
      await transfer(user, '10000');
      await user.click(within(await screen.findByRole('dialog', { name: /dips into your fund/i })).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: /dips into your fund/i })).not.toBeInTheDocument());
      expect(await repo.db.entries.count()).toBe(1); // only the set-aside

      // The transfer sheet is still open after cancelling, so change the amount there.
      const sheet = screen.getByRole('dialog', { name: 'Transfer' });
      const box = within(sheet).getByRole('textbox');
      await user.clear(box); await user.type(box, '5000'); // 14,200 - 5,000 = 9,200, still above the fund
      await user.click(within(sheet).getByRole('button', { name: 'Save transfer' }));
      await waitFor(async () => expect(await repo.db.entries.count()).toBe(2));
      expect(screen.queryByRole('dialog', { name: /dips into your fund/i })).not.toBeInTheDocument();
    });
  });

  describe('spending taken from the fund by typing it', () => {
    const begin = async (): Promise<{ repo: ReturnType<typeof freshRepo>; user: ReturnType<typeof userEvent.setup>; indian: string }> => {
      const user = userEvent.setup();
      const repo = freshRepo();
      await repo.setup({ ...SETUP, recurring: [] });
      const indian = (await repo.db.accounts.toArray()).find((a) => a.name === 'Indian Bank')!.id;
      await repo.saveSettings({ fundAccountId: indian });
      await repo.setAside(300_000, '2026-11-01');
      window.location.hash = '/add';
      mount(repo);
      await user.click(await screen.findByRole('button', { name: 'Type or speak' }));
      return { repo, user, indian };
    };

    it('records the spending from the fund account and lowers the fund in one go', async () => {
      const { repo, user, indian } = await begin();
      await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), 'i have spent 2000 for hospital from emergency fund');
      expect(await screen.findByText('From Emergency fund')).toBeInTheDocument();
      await user.click(await screen.findByRole('button', { name: 'Save 1 entry' }));
      await waitFor(async () => expect((await repo.db.entries.toArray()).map((e) => e.type).sort()).toEqual(['expense', 'fund_release', 'set_aside']));
      const all = await repo.db.entries.toArray();
      expect(all.find((e) => e.type === 'expense')).toMatchObject({ amount: 200_000, accountId: indian });
      expect(all.find((e) => e.type === 'fund_release')).toMatchObject({ amount: 200_000 });
      expect(screen.queryByRole('dialog', { name: /dips into your fund/i })).not.toBeInTheDocument();
    });

    it('will not save more than the fund holds', async () => {
      const { user } = await begin();
      await user.type(await screen.findByRole('textbox', { name: /what did you spend/i }), '5000 hospital from emergency fund');
      expect(await screen.findByText(/which is less than the/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save 1 entry' })).toBeDisabled();
    });
  });
});
