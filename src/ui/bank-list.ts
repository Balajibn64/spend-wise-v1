import type { AccountKind } from '../domain/model';

export interface Choice { name: string; kind: AccountKind }
export interface ChoiceGroup { title: string; items: Choice[] }

const banks = (...names: string[]): Choice[] => names.map((name) => ({ name, kind: 'bank' }));

/** Banks in India, by kind. Co-operative and regional banks are too many to list: those are added by name. */
export const BANK_GROUPS: ChoiceGroup[] = [
  { title: 'Public sector banks', items: banks('State Bank of India', 'Punjab National Bank', 'Bank of Baroda', 'Canara Bank', 'Union Bank of India', 'Bank of India', 'Indian Bank', 'Central Bank of India', 'Indian Overseas Bank', 'UCO Bank', 'Bank of Maharashtra', 'Punjab & Sind Bank') },
  { title: 'Private banks', items: banks('HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'IndusInd Bank', 'Yes Bank', 'IDFC First Bank', 'IDBI Bank', 'Federal Bank', 'South Indian Bank', 'Karur Vysya Bank', 'City Union Bank', 'Tamilnad Mercantile Bank', 'Karnataka Bank', 'RBL Bank', 'Bandhan Bank', 'CSB Bank', 'DCB Bank', 'Dhanlaxmi Bank', 'Jammu & Kashmir Bank', 'Nainital Bank') },
  { title: 'Small finance banks', items: banks('AU Small Finance Bank', 'Equitas Small Finance Bank', 'Ujjivan Small Finance Bank', 'Jana Small Finance Bank', 'ESAF Small Finance Bank', 'Suryoday Small Finance Bank', 'Utkarsh Small Finance Bank', 'Capital Small Finance Bank', 'Fincare Small Finance Bank', 'North East Small Finance Bank') },
  { title: 'Payments banks and post office', items: banks('India Post Payments Bank', 'Post Office Savings', 'Airtel Payments Bank', 'Paytm Payments Bank', 'Fino Payments Bank', 'Jio Payments Bank') },
  { title: 'Foreign banks in India', items: banks('Standard Chartered Bank', 'HSBC', 'Citibank', 'DBS Bank India') },
];

/** Apps that hold money themselves. Google Pay, PhonePe and BHIM only move money from your bank, so choose that bank instead. */
export const WALLET_APPS: Choice[] = ['Amazon Pay', 'Paytm Wallet', 'PhonePe Wallet', 'MobiKwik', 'Freecharge', 'Airtel Money'].map((name) => ({ name, kind: 'wallet' }));

export const CASH_CHOICES: Choice[] = [{ name: 'Cash', kind: 'cash' }];

export const ALL_CHOICES: Choice[] = [...BANK_GROUPS.flatMap((g) => g.items), ...WALLET_APPS, ...CASH_CHOICES];

/** Shown before anything is typed, so most people need one tap. */
export const POPULAR: Choice[] = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Indian Bank', 'Canara Bank', 'Bank of Baroda', 'Amazon Pay', 'Paytm Wallet', 'Cash']
  .map((n) => ALL_CHOICES.find((c) => c.name === n) as Choice);
