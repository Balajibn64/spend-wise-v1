# User Requirements

Status key: **Approved** = confirmed by the user. **Stated** = in the design brief but details not yet discussed. **Proposed** = my suggestion only.
Detailed numbering (FR1–FR24, NFR1–NFR11) lives in `docs/03-requirements.md`.

## Financial facts (Approved)
- Accounts: HDFC Bank (salary), Indian Bank (daily use), Cash, Amazon Pay balance (rewards and cashback in; spent on Amazon or bills; no bank top-ups).
- Free money after commitments: about ₹4,000–5,000 a month. No savings yet. Wants to save ₹2,000–₹5,000 a month.
- Fixed monthly: rent ₹6,500; mobile EMI ₹4,600; recharges about ₹1,000 (self, mother, DTH, sometimes father).
- Seettu: run by someone else; user's share ₹8,000–13,000 of a ₹19,000–25,000 instalment; father's contribution is a gift; paid every month; payout month decided by draw or bid; payout is the user's.
- Lending: Sangam money for father (about ₹5,000); other people; wants total owed, reminders, partial repayments, and money-with-others view. No interest.
- Pass-through family money: can be a mix, user-pays-first-then-reimbursed, or leftover/shortfall.

## Capture (Approved)
Type a sentence ("200 rs for crackers"); speak several at once ("20 rs for tea, 100 for petrol"); category suggestion with one-tap confirm for new categories; always preview before saving; no SMS reading.

## Features by release (Approved, `docs/04-feature-plan.md`)
**MVP:** quick entry (text and voice), accounts and transfers, balance check, all money types, people ledger, recurring payments and upcoming list, safe-to-spend, ₹10,000 starter fund, monthly summary, export/import backup.
**1.1:** per-category budgets, trends, "could skip" flag, PIN lock, Android notifications.
**Later:** free-database sync, laptop view.

## From the design brief
| Item | Status | Note |
|---|---|---|
| Multiple bank accounts | Approved | HDFC, Indian Bank, plus Amazon Pay and cash |
| Income and expense tracking | Approved | |
| Monthly budgets | Approved for 1.1 | MVP shows one safe-to-spend number instead |
| Savings goals | Approved | ₹10,000 starter fund in MVP |
| Emergency fund management | Approved | Same thing as the starter fund: one savings goal named "Emergency fund", first target ₹10,000. No separate module. Other goals can be added later |
| Recurring payments and bills | Approved | |
| Cash and transfers | Approved | |
| Import from other apps and sheets | Approved | Bring in past data from Money Manager or any other app or spreadsheet. Chosen: **any Excel or CSV file, with the user matching columns, accounts and categories** (Approved). A ready-made Money Manager preset only if its export format is later confirmed. **Proposed:** MVP release; duplicates detected and skipped by default; whole import can be undone; imported history does not change today's balances (Approved). Distinct from backup restore, which reads only Spend Wise's own files |
| Amount colours | Approved | Red for spending, green for income and savings (decision 23) |
| Subcategories | Approved | A main category (for example Food) contains subcategories (Snacks, Groceries, Tea, Eating out). Spending in a subcategory counts toward its main category. Two levels only; an entry may sit directly in the main category (Approved with the starter list). **Starter list (Approved, editable in Settings):** Food (Snacks, Groceries, Tea, Eating out); Transport (Petrol, Auto and bus); Bills (Mobile, Recharges, Electricity); Festival; Health; Shopping; Other |
| Analytics and spending insights | Approved (priority) | Main question the user wants answered: **where the money went** this month (category breakdown, biggest first). Monthly summary in MVP, trends in 1.1. Saving progress, "could skip" total and a run-short forecast are secondary and **Proposed** |
| Notifications | Approved (events) | User wants alerts for: (1) a payment due soon, (2) money owed to the user for a while or a set reminder date reached, (3) nothing logged today, (4) safe-to-spend running low. Not chosen: backup reminder as a phone alert (kept as an in-app banner, **Proposed**, because data lives only on the phone). In-app lists in MVP; phone alerts timing depends on platform (see decision 17) |
| Light and dark mode | Approved | |
| Accessibility | Stated | **To be discussed:** any needs beyond contrast, tap size and font scaling |

## Non-functional (Approved)
Data stays on the phone with export and backup (D2). Money in rupees, Indian formats (D9). Offline-first. Free to run. Voice via Chrome, switchable off (D8). Accurate, tested calculations.

## To be discussed (one at a time)
1. ~~How to use Figma with this project~~ Resolved (decision 14 in `DESIGN_DECISIONS.md`).
2. ~~Emergency fund: same as starter fund, or separate?~~ Resolved: same thing.
3. ~~Which analytics and insights matter most.~~ Resolved: where the money went.
4. ~~Which events should send notifications.~~ Resolved: due soon, owed money or reminder date, nothing logged today, low safe-to-spend.
5. ~~Reference apps the user already likes or dislikes.~~ Resolved: no preference; references are chosen in Phase 2 and shown for approval.
