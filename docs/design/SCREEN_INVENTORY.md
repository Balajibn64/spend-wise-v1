# Screen Inventory (Phase 3) – DRAFT, awaiting user approval

All **Proposed**. "MVP" and "1.1" follow the approved feature plan. Navigation assumes Option B (see `INFORMATION_ARCHITECTURE.md`). Exploratory mockups exist for Home, Add, Upcoming and People but are not approved.

| ID | Screen | Module | Release | Notes |
|---|---|---|---|---|
| **Home** | | | | |
| H1 | Home | Home | MVP | Safe-to-spend, month line, accounts, due soon, with others, Emergency fund |
| H2 | Notifications | Notifications | MVP | In-app list of the four alert types |
| H3 | Settings | Settings | MVP | List of settings sections |
| S1 | Voice and input | Settings | MVP | Voice on/off, default account |
| S2 | Categories | Settings | MVP | Rename, merge, delete |
| S3 | Reminders | Settings | MVP | Which alerts, what time |
| S4 | Appearance | Settings | MVP | Light/dark/system, text size |
| S5 | Backup and restore | Settings | MVP | Export, restore, last backup, reminder banner |
| S6 | PIN lock | Settings | 1.1 | |
| IM1 | Import: choose a file | Settings | MVP (proposed) | CSV or Excel, earlier imports with Undo |
| IM2 | Import: match columns | Settings | MVP (proposed) | Date, amount, spending/income, category, subcategory, account, note |
| IM3 | Import: match names | Settings | MVP (proposed) | Accounts, categories, types found in the file |
| IM4 | Import: check and import | Settings | MVP (proposed) | Ready, duplicates, needs attention |
| IM5 | Import: result | Settings | MVP (proposed) | Counts, view entries, Undo this import |
| **Add** | | | | |
| A1 | Add | Capture | MVP | Text box, speak button, quick chips, preview list |
| A2 | Edit item | Capture | MVP | Amount, name, category, account, date, type, person, split funding |
| A3 | New category | Capture | MVP | Accept or pick existing |
| A4 | Listening | Capture | MVP | Voice state, shows heard text |
| **Entries** | | | | |
| E1 | Entries | Entries | MVP | Grouped by day, search, filter by account, type, category |
| E2 | Entry detail | Entries | MVP | View, edit, delete, undo |
| **People** | | | | |
| P1 | People | People | MVP | Totals owed and held, needs-reminder list, everyone |
| P2 | Person detail | People | MVP | Timeline, add repayment, set reminder |
| P3 | Add repayment | People | MVP | Sheet |
| **Upcoming** | | | | |
| U1 | Upcoming | Upcoming | MVP | This week, later this month, paid |
| U2 | Mark paid / enter amount | Upcoming | MVP | Sheet; includes family support for seettu, split funding |
| U3 | Commitment detail / edit | Upcoming | MVP | Name, amount fixed or varies, due day, account, end date |
| U4 | Seettu detail | Upcoming | MVP | Paid, payout, net position, record payout |
| **Accounts** | | | | |
| AC1 | Accounts | Accounts | MVP | Balances, total |
| AC2 | Account detail | Accounts | MVP | Entries for one account |
| AC3 | Transfer | Accounts | MVP | |
| AC4 | Balance check | Accounts | MVP | Real balance vs app balance, record unlogged |
| AC5 | Add/edit account | Accounts | MVP | |
| **Savings** | | | | |
| SV1 | Emergency fund | Savings | MVP | Progress to ₹10,000, add to it, monthly savings target |
| **Insights** | | | | |
| I1 | Where money went | Insights | MVP | Month switcher, income / spent / saved, categories biggest first |
| I2 | Category detail | Insights | MVP | The entries behind a category |
| I3 | Trends | Insights | 1.1 | Month-by-month |
| I4 | Budgets | Insights | 1.1 | Per-category limits |
| **First run** | | | | |
| O1 | Welcome | Setup | MVP | |
| O2 | Accounts and opening balances | Setup | MVP | |
| O3 | Commitments | Setup | MVP | |
| O4 | Voice permission | Setup | MVP | |
| **States** | | | | |
| X1 | Empty states | All | MVP | One per list screen, each says what to do next |
| X2 | Error and offline messages | All | MVP | Voice unavailable, restore failed, and similar |

**Totals:** 43 rows: 40 for the MVP (including the five import screens, proposed) and 3 for version 1.1 (S6 PIN lock, I3 Trends, I4 Budgets). Import wireframes: `wireframes-3.html`. Some rows are sheets or states, not full pages.

Wireframe coverage (Phase 4): batch 1 (`wireframes.html`) covers H1, A1, A2, U1, U2, P1, P2, E1, I1. Batch 2 (`wireframes-2.html`) covers AC1–AC5, SV1, U3, U4, A3, A4, E2, I2, P3, H2, H3, S1–S5, O1–O4, X1, X2. Not yet drawn: S6, I3, I4 (version 1.1).
