import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, SETUP } from '../data/testing';
import { App } from './App';
import { AppProvider } from './app-context';

beforeAll(() => {
  window.matchMedia = window.matchMedia ?? ((q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList);
});
beforeEach(() => { window.location.hash = '/'; });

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
    await user.type(screen.getByLabelText('HDFC Bank balance'), '14200');
    await user.type(screen.getByLabelText('Indian Bank balance'), '3150');
    await user.type(screen.getByLabelText('Cash balance'), '640');
    await user.type(screen.getByLabelText('Amazon Pay balance'), '180');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: /not now/i }));
    expect(await screen.findByText('Safe to spend')).toBeInTheDocument();
    // 14,200 + 3,150 + 640; no monthly payments were switched on
    await waitFor(async () => expect((await repo.getSettings()).onboardingDone).toBe(true));
    expect(await repo.db.accounts.count()).toBe(4);
    expect(screen.getByText(/in all/)).toHaveTextContent('₹ 17,990');
  });

  it('needs at least one account, and lets you add one that is not in the list', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: /set up/i }));
    await user.click(screen.getByRole('button', { name: 'Remove Cash' }));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await user.type(screen.getByLabelText('Find your account'), 'Mylapore Co-operative');
    await user.click(screen.getByRole('button', { name: /^Add Mylapore Co-operative$/ }));
    expect(screen.getByLabelText('Mylapore Co-operative balance')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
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
    expect(screen.getByLabelText('PhonePe Wallet balance')).toBeInTheDocument();
  });

  it('does not accept a bad opening balance', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: /set up/i }));
    await user.type(screen.getByLabelText('Find your account'), 'hdfc');
    await user.click(screen.getByRole('option', { name: /^HDFC Bank/ }));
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

  it('quick spend: preview, save, and safe-to-spend falls; undo restores it', async () => {
    const user = userEvent.setup();
    const repo = await ready();
    const safeBefore = document.querySelector('.purse .t-hero')!.textContent;
    await user.click(screen.getByRole('link', { name: /add entry/i }));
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

  it('asks about a category it does not know', async () => {
    const user = userEvent.setup();
    await ready();
    await user.click(screen.getByRole('link', { name: /add entry/i }));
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
    await user.click(screen.getByRole('link', { name: /add entry/i }));
    await screen.findByRole('textbox', { name: /what did you spend/i });
    expect(screen.queryByRole('button', { name: /speak/i })).not.toBeInTheDocument();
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
      await user.click(screen.getByRole('link', { name: /add entry/i }));
      await user.click(await screen.findByRole('button', { name: /speak/i }));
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
    await user.click(screen.getByRole('link', { name: /add entry/i }));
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
    await user.click(await screen.findByRole('button', { name: 'Enter amount' }));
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
    const inAll = amountOf(sect.querySelector('.sect-h .cap')?.textContent);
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

    it('lists the account without the fund, and shows the fund and free parts on its own page', async () => {
      const { repo, user } = await start();
      expect(await screen.findByText('Not counting ₹ 5,000 Emergency fund')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'HDFC Bank, ₹\u202F9,200' }));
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
