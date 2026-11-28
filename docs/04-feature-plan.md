# 04 – Feature Planning (DRAFT – awaiting user review)

Principle: the first release must fix the user's main problem (forgetting to log) and must be safe (the data lives only on the phone), so capture and backup come first.

## MVP (must have)
| Feature | Requirements | Note |
|---|---|---|
| Quick text entry, multi-item, with preview | FR1, FR2, FR5 | Rule-based parser, no paid AI service |
| Category suggestion with one-tap new-category confirm | FR4 | Remembers corrections |
| Voice entry (Chrome) with settings switch | FR3 | Built after text entry works |
| Accounts, balances, transfers | FR6, FR7 | HDFC, Indian Bank, Cash, Amazon Pay wallet (rewards and cashback in, spent on Amazon or bills) |
| Balance check | FR8 | Fixes forgotten entries |
| Entry types incl. family support, seettu, pass-through | FR9, FR10 | Split funding in simple form (own share + family share) |
| People ledger: lending, partial repayment, reimbursements, in-app overdue list | FR11–13 | |
| Recurring commitments + upcoming list | FR14–16 | Variable amounts asked at due time |
| Safe-to-spend figure | FR19 | The main home-screen number |
| Savings goal (₹10,000 starter fund) + monthly savings progress | FR18 | Seettu counts as savings |
| Monthly summary | FR20 | Income, expenses, savings, category breakdown |
| Export, import/restore, backup reminder | FR23, FR24 | Included in the MVP because data lives only on the phone |

## Version 1.1 (should have)
- Per-category budget limits (FR17)
- Trends across months (FR21)
- "Could skip" flag and total (FR22)
- PIN lock (NFR1)
- Android notifications for reminders (in-app list is in the MVP)

## Later (could have)
- Move storage to a free database with sync, and a laptop view (NFR8 keeps this possible)
- Smarter category learning, receipt photos

## Challenged
- **Per-category budgets moved out of the MVP.** With ₹4,000–5,000 of free money, one number (safe-to-spend, plus the monthly free-money limit) is more useful than a budget for each of ten categories. Add per-category limits once there are 2–3 months of real data.
- **PIN lock moved to 1.1.** The phone already has its own lock; the backup export matters more.
- **Trends moved out.** They need several months of data to mean anything.

## Proposed build order (to be fixed in Step 7)
1. Entries, accounts, transfers, balance check, export/import
2. Voice and category learning
3. Recurring commitments and seettu
4. People ledger
5. Safe-to-spend, savings goal, monthly summary
