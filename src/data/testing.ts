import { Repository, type SetupInput } from './repository';
import { SpendWiseDB } from './db';

let n = 0;
/** A fresh in-memory database for each test. */
export function freshRepo(): Repository {
  n += 1;
  return new Repository(new SpendWiseDB(`test-${n}-${Math.random().toString(36).slice(2)}`));
}

export const SETUP: SetupInput = {
  accounts: [
    { name: 'HDFC Bank', kind: 'bank', openingBalance: 1_420_000 },
    { name: 'Indian Bank', kind: 'bank', openingBalance: 315_000 },
    { name: 'Cash', kind: 'cash', openingBalance: 64_000 },
    { name: 'Amazon Pay', kind: 'wallet', openingBalance: 18_000 },
  ],
  recurring: [
    { name: 'Rent', defaultAmount: 650_000, amountVaries: false, dueDay: 5, accountName: 'HDFC Bank', type: 'expense' },
    { name: 'Seettu', defaultAmount: 1_000_000, amountVaries: true, dueDay: 25, accountName: 'HDFC Bank', type: 'seettu_instalment' },
  ],
};
