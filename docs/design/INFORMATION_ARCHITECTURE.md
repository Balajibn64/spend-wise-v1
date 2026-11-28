# Information Architecture (Phase 3) – DRAFT, awaiting user approval

Everything here is **Proposed** until approved. Inputs: approved Product Brief and requirements, approved UX research.

## Modules
| Module | Purpose | Release |
|---|---|---|
| Capture | Add entries by typing or speaking, with preview | MVP |
| Entries | History of everything recorded: search, filter, edit, undo | MVP |
| Accounts | HDFC, Indian Bank, Cash, Amazon Pay: balances, transfers, balance check | MVP |
| People | Money owed to you, money you hold for others, repayments, reminders | MVP |
| Upcoming | Rent, mobile EMI, recharges, seettu: what is due and when; mark paid | MVP |
| Savings | The Emergency fund goal (target ₹10,000) and the seettu net position | MVP |
| Insights | Where the money went this month; income, spent, saved | MVP (trends and budgets in 1.1) |
| Notifications | The four alert types, in-app list and phone alerts | MVP in-app, phone alerts as platform allows |
| Settings and data | Voice, default account, categories, appearance (theme, text size), reminders, backup and restore | MVP (PIN lock in 1.1) |
| First-run setup | Accounts, opening balances, commitments, voice permission | MVP |

## Gap found in the earlier sketch
The first navigation sketch had no way to browse or correct past entries. Because forgetting and mistyping are the core problem, **Entries** is now a main destination.

## Navigation options

### Option B (recommended): four destinations and a raised Add button
```
 Home      Entries      [ ＋ ]      People      Insights
```
- **No "More" drawer.** Items that were in More move to where people already look for them:
  - Notifications: bell icon at the top of Home.
  - Settings: gear icon at the top of Home.
  - Upcoming: "Due soon" on Home with "See all"; also reached from notifications.
  - Accounts: tap the accounts section on Home.
  - Emergency fund: tap the savings section on Home.
- Home becomes the hub, which suits the research finding that fewer, grouped destinations beat many tabs.
- **Risk:** Upcoming is one level deeper. Mitigation: Home already shows the month line and "Due soon".

### Option A (earlier sketch): Home, People, Add, Upcoming, More
- Upcoming is one tap away, but Entries and Insights live in a "More" drawer, and Entries is missing.

Recommendation: **Option B.** Insights ("where did the money go") is a stated top question, and Entries is needed for corrections, so both earn a bottom-bar slot more than Upcoming does.

## Structure (Option B)
```
Home
 ├─ Notifications (bell)
 ├─ Settings (gear)
 │    ├─ Voice and input
 │    ├─ Categories
 │    ├─ Reminders
 │    ├─ Appearance (theme, text size)
 │    ├─ Backup and restore
 │    └─ Import data (choose file, match columns, match names, check, result)
 ├─ Upcoming (Due soon > See all)
 │    ├─ Recurring item detail / edit
 │    └─ Seettu detail
 ├─ Accounts
 │    ├─ Account detail
 │    ├─ Transfer
 │    └─ Balance check
 └─ Emergency fund
Entries
 └─ Entry detail
Add (sheet over any screen)
 └─ Edit item, New category, Voice listening
People
 └─ Person detail (add repayment, set reminder)
Insights
 └─ Category detail (the entries behind a category)
```

## Rules
- Add is reachable from every main screen and opens as a sheet, so the user returns to where they were.
- Every screen reached from Home goes back to Home.
- Plain-language labels throughout (for example "Ravi owes you", never "receivable").
- Every destructive action (delete an entry, settle a person) can be undone.
