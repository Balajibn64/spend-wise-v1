# 05 – Solution Architecture (DRAFT – awaiting user review)

## Shape of the system
A static, installable web app (PWA). No backend, no server database, no accounts. All data lives in the browser's IndexedDB on the phone. The only external call is Chrome's speech recognition (decision D8).

```
UI (React screens)
   |
Domain  (pure functions: parser, balances, people ledger, safe-to-spend, summaries)  <- unit tested
   |
Data layer (Repository interface)  ->  IndexedDB via Dexie   (later: any free DB)
```

The domain code never touches storage directly. It talks to a repository interface, which is what lets storage move to a free database later (NFR8) without rewriting the app.

## Technology stack (proposed)
| Need | Choice | Why |
|---|---|---|
| UI | React + TypeScript + Vite | Common, well documented, strong typing for money code |
| Offline and install | PWA (vite-plugin-pwa, service worker) | Home-screen install from Chrome, works offline, no app store |
| Storage | IndexedDB through Dexie | Structured queries, transactions, large capacity |
| Voice | Web Speech API (Chrome) | Free, Indian English supported |
| Sentence parsing | Own rule-based parser (TypeScript) | Free, private, predictable; no paid AI |
| Tests | Vitest (unit, integration), Playwright (a few end-to-end) | Free |
| Hosting | GitHub Pages or Cloudflare Pages (free) | Serves app code only; your data never goes there. HTTPS is required for install and voice |

## Money rules
- Everything the user sees or types is in **rupees** (₹, lakh grouping, e.g. ₹1,00,000). Paise are shown only when an amount has them (₹3.45), never as ₹200.00.
- Internally, amounts are stored as whole integers of the smallest unit (1 rupee = 100 units), purely to avoid floating-point rounding errors. The user never sees or enters these units. No floating-point money anywhere.
- Dates are stored as local calendar dates (`YYYY-MM-DD`), so there are no time-zone surprises.
- Balances and reports are **derived** from the entries, never stored, so they cannot drift. Deleting an entry is a soft delete, so history stays traceable.

## Data model
**accounts**: id, name, kind (bank, cash or wallet), openingBalance, archived. The Amazon Pay balance is a wallet.
**categories**: id, name, kind (expense or income), parentId (optional; one level of subcategories), archived. A transaction points to one category, which may be a main category or a subcategory; a main category's total is its own entries plus those of its subcategories.
**categoryRules**: keyword, categoryId (learned from the user's confirmations and corrections).
**people**: id, name, remindOn (optional date).
**recurring**: id, name, type, defaultAmount, amountVaries, dueDay, accountId, endDate or remainingCount.
**goals**: id, name, targetAmount.
**settings**: voice on/off, default account, backup reminder day, last backup.
**transactions** (the one central table): id, date, type, amount, accountId, toAccountId (transfers), categoryId, description, personId, othersShare, recurringId, importBatchId (optional), deletedAt.

### How each money type is recorded
Each person has one **signed running balance**: positive means they owe you, negative means you hold money for them.

| Type | Account effect | Your spending | Person balance |
|---|---|---|---|
| expense | - amount | amount - othersShare | + othersShare (if someone else paid part) |
| income (salary, other) | + amount | none | none |
| family support (gift) | + amount | none | none |
| reward / cashback (for example into Amazon Pay) | + amount (wallet) | none; counted as reward income, shown apart from salary | none |
| set aside for the Emergency fund | none (the money stays in its account) | none | none; raises the fund and lowers safe-to-spend |
| transfer | one account -, another + | none | none |
| lend | - amount | none | + amount |
| repayment received | + amount | none | - amount |
| pass-through in (family sends money to be paid onward) | + amount | none | - amount |
| seettu instalment | - amount | none (counts as spending, under Seettu) | none |
| seettu payout | + amount | none | none |
| balance adjustment | +/- difference | none | none |

Worked examples:
- **EMI ₹5,000, family sent ₹3,000 earlier:** pass-through in ₹3,000 (person balance -3,000). The EMI is an expense of ₹5,000 with othersShare ₹3,000: your spending ₹2,000, person balance returns to 0.
- **You pay ₹5,000 first, family reimburses ₹3,000 later:** expense ₹5,000 with othersShare ₹3,000 (person owes you 3,000), then repayment received ₹3,000 brings it to 0.
- **Family sends ₹3,000, payment is only ₹2,800:** ₹200 stays as -200 on that person: money you are holding for them.
- **Seettu ₹20,000 with your father sending ₹11,000:** family support ₹11,000 into the account, seettu instalment ₹20,000 out of it.

## Derived figures
- **Account balance** = opening balance + sum of account effects.
- **All your money** = bank accounts + cash. The Amazon Pay wallet is shown separately and is not in this total (decision 27).
- **Safe-to-spend** = bank and cash balances (the Amazon Pay wallet is left out, decision 28) - money held for people (sum of negative person balances) - money set aside in the Emergency fund - recurring commitments still due this month. Money owed to you is shown separately and not counted.
- **Monthly spending** = sum of your spending column only.
- **Savings** = seettu instalments and savings-goal contributions. How a seettu payout and the remaining instalments after it are shown is an open point for Step 6.

## Import from Excel or CSV (design)
- The file is read in the browser on the phone (a spreadsheet-reading library for Excel files); nothing is uploaded.
- Steps: read rows, user matches columns, user matches account, category and type names, the app validates each row (date, amount, type) and flags duplicates (same date, amount and note as an existing entry), then saves the ready rows in one transaction.
- Each import is stored as an **imports** record (id, file name, time, entry count, and the starting-balance adjustment made for each account). Every imported entry carries its `importBatchId`.
- **Balances stay as they are today (decision 25):** for each account the app adds an adjustment to its starting balance equal to minus the net effect of the imported entries, so the balance, safe-to-spend and the Emergency fund do not move. Undo deletes the batch's entries and reverses the adjustments.
- Old Excel (.xls) files may need a different reader than .xlsx; to be checked at build time.

## Sentence parser (design)
1. **Normalize:** "rs", "₹", "rupees", "k", and number words ("two hundred") become amounts.
2. **Split** into segments on commas, "and" and "then", and at number boundaries ("20 tea 100 petrol").
3. **Extract per segment:** amount, account hint ("from hdfc", "cash"), date hint ("yesterday"), person ("to Ravi", "lent Ravi").
4. **Detect type** from words such as lent, got back, salary, transfer, seettu, EMI; default is expense.
5. **Pick the category:** the user's learned rules first, then a built-in keyword list, then similarity matching. If nothing fits, propose a new category named from the item, for one-tap confirmation.
6. **Show a preview**, always. The parser will sometimes be wrong, so you confirm before anything is saved, and each correction teaches the rules.

## Security and privacy
- No server, no accounts, no analytics, no third-party scripts.
- Ask the browser for persistent storage so Chrome does not clear the data (NFR7).
- Export file is plain JSON at first; optional passphrase encryption (Web Crypto) can be added in 1.1.
- Voice sends only audio to Google; the switch in settings turns it off.

## Integrations
Only the Web Speech API. No bank, SMS or payment integrations.

## Folder layout (planned)
`src/domain` (parser, ledger, summaries), `src/data` (repository interface + Dexie), `src/ui` (screens), `tests`.

## Open points
- Seettu presentation after the payout (Step 6).
- Whether to encrypt the export file in the MVP or 1.1.
