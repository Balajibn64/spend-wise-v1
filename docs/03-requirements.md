# 03 – Requirement Analysis (DRAFT – awaiting user review)

Priority tags are proposals only; final MVP scope is decided in Step 4 (Feature Planning).

## Functional requirements

### A. Capture
- **FR1 Quick entry.** One text box. A sentence like "200 rs for crackers" becomes an entry with amount, description, category, account and date. A preview is shown before saving.
- **FR2 Multi-item entry.** One sentence can hold several items ("20 rs for tea, 100 for petrol") and creates one entry per item.
- **FR3 Voice entry.** The same as FR1/FR2, spoken instead of typed.
- **FR4 Category assignment.** The app matches an item to an existing category. If nothing fits, it proposes a new category for one-tap confirmation. It remembers corrections ("tea" -> Food).
- **FR5 Edit and delete** any entry. Default "paid from" account is configurable (Indian Bank, Cash, ...), and can be named in the sentence ("from HDFC", "cash").

### B. Accounts and balances
- **FR6 Accounts.** HDFC, Indian Bank, Cash and the **Amazon Pay balance** (a wallet), plus user-added accounts, each with an opening balance. Balances are calculated from entries. Amazon Pay only receives rewards and cashback and is spent on Amazon purchases or bill payments; money is never topped up into it from a bank.
- **FR7 Transfers** between accounts (for example HDFC -> Indian Bank). Never counted as spending.
- **FR8 Balance check.** The user types the real balance of an account. The app shows the difference against its own figure and offers to record it as an "unlogged difference" so balances stay right even when entries were forgotten.

### C. Money types
- **FR9 Entry types:** expense, income (salary / other), family support, **reward / cashback**, pass-through, lending, repayment, transfer, seettu instalment, seettu payout. A reward is recorded on its own, shown apart from salary, and is not netted against the purchase that earned it. Each affects totals differently (see 01-problem-discovery.md).
- **FR10 Split funding.** One payment can have several sources, for example a ₹5,000 EMI funded ₹3,000 by family and ₹2,000 by the user. Only the user's share is the user's expense.

### D. People ledger
- **FR11 Per-person balance:** what they owe the user, or what the user holds for them.
- **FR12 Lending, partial repayments, pending reimbursements, leftover and shortfall** handling.
- **FR13 Reminders.** A reminder date per person or loan, plus an automatic "it's been a while" prompt. An overdue list is shown in the app.

### E. Recurring payments
- **FR14 Recurring commitments** (rent, mobile EMI, recharges, seettu) with due day, account, and an optional end date or remaining instalments.
- **FR15 Variable amounts.** The seettu and recharge amounts change each month, so the app asks for the amount when it falls due.
- **FR16 Upcoming list.** Shows what is due in the next days, and marks an item as paid to create the entry.

### F. Budget, savings and availability
- **FR17 Monthly budget** with fixed commitments pre-allocated and a simple limit per spending category.
- **FR18 Savings target** per month and a savings goal (proposed first goal: ₹10,000 starter fund) with progress. Seettu instalments count as savings.
- **FR19 Safe-to-spend** figure: account balances + cash, minus money held for others, minus commitments still due this month. Money owed to the user is shown separately, not included.

### G. Reports
- **FR20 Monthly summary:** income, expenses, savings, and a category breakdown.
- **FR21 Trends** across months.
- **FR22 "Could skip" flag.** The user can mark categories or entries as unnecessary, and the app totals them. The app will not try to judge this on its own.

### H. Data safety
- **FR23 Export** to a file (JSON for full backup, CSV for spreadsheets) and **import / restore**.
- **FR24 Backup reminder** (for example weekly), since the data lives only on the phone.

## Non-functional requirements
- **NFR1 Privacy.** All data is stored on the phone. No analytics, no ads, no third-party trackers. Optional PIN lock on the app.
- **NFR2 Accuracy.** Money is stored as whole paise (integers), never floating-point. Balances and reports are always derived from the entry history, so they cannot drift.
- **NFR3 Offline-first.** Every feature except voice recognition works without internet.
- **NFR4 Speed.** Opens straight to the entry box. Saving an everyday entry takes under 10 seconds.
- **NFR5 Simplicity.** One-hand phone use, few taps, no required setup beyond accounts.
- **NFR6 Installable.** Can be added to the Android home screen from Chrome, with no app store.
- **NFR7 Durability.** Request persistent storage so Chrome does not clear the data, and make backup easy (FR23, FR24).
- **NFR8 Portability.** Data access sits behind a separate layer so storage can later move to a free database without rewriting the app.
- **NFR9 Cost.** No paid services or subscriptions.
- **NFR10 Testability.** All money calculations are covered by automated tests (Step 9).
- **NFR11 Indian formats.** ₹ symbol and lakh grouping (1,00,000), dates in DD/MM.

## Challenged and left out
- Bank connection, SMS reading and receipt scanning: out (SMS cannot say what the spend was for; the others are costly or invasive).
- Multi-currency, investments, interest calculation, multiple users: out for now.
- Automatic judgment of "unnecessary" spending: replaced by the manual "could skip" flag (FR22).
- Heavy charts: kept to a few simple views.

## Risks to decide
- **R1 Voice privacy.** Chrome's built-in speech recognition on Android normally sends audio to Google's servers. It is free and accurate for Indian English, but it conflicts with the "all data stays on the phone" goal. **Decided (D8):** use Chrome voice, with an on/off switch in settings.
