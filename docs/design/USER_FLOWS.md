# User Flows (Phase 3) – DRAFT, awaiting user approval

All flows are **Proposed**. They come from situations the user described. Screen IDs refer to `SCREEN_INVENTORY.md`.

## J1 Quick spend by typing
Open app → Add (A1) already has the cursor in the box → type "200 rs for crackers" → preview row appears → Save → toast "Saved ₹200, Undo" → back to where the user was.

## J2 Several items by voice
Tap Add (A1) → Speak (A4 shows it is listening) → say "20 rs for tea, 100 for petrol" → text appears, preview shows 2 rows → fix anything by tapping the row (A2) → Save 2 entries.
*If voice is off or unavailable:* the Speak button is hidden and typing works the same way.

## J3 A new category
Preview row for "crackers" shows a **New category** tag (A3) → tap to accept the suggested name or pick an existing category → Save. Next time "crackers" matches automatically.

## J4 Family sends money, then the EMI is paid from it
1. Add: "father sent 3000" → recorded as money held for Father (P2 shows "You hold ₹3,000 for Father").
2. Upcoming (U1): Mobile EMI → Mark paid (U2) → choose "Part from Father: ₹3,000" → your own share ₹1,600 → Save.
3. Father's balance returns to ₹0. If only part was used, the rest stays as "You hold ₹X for Father".

## J5 Paying first, family reimburses later
Mark EMI paid (U2) with "Others owe me ₹3,000" and pick Father → P2 shows "Father owes you ₹3,000" → later Add: "father sent 3000" or P2 → Add repayment → balance returns to ₹0.

## J6 Lending and partial repayment
Add: "lent Ravi 2000" → Ravi appears in People (P1) with a reminder suggestion → later P2 → Add repayment ₹500 → "Ravi owes you ₹1,500". Set reminder date from P2.

## J7 Monthly seettu instalment
Notification or Upcoming (U1): Seettu is due → Enter amount (U2): total this month ₹20,000, family support ₹11,000 → Save → two entries are made (family support in, seettu instalment out) → Seettu detail (U4) updates paid total and net position.

## J8 Seettu payout arrives
Seettu detail (U4) → Record payout → enter amount → the app shows the new net position ("still to put in ₹X") and asks how much to move into the Emergency fund → Save.

## J9 Fixed recurring payment
Upcoming (U1): Rent → Mark paid → confirm account → done in one step (amount is fixed).

## J10 Transfer between accounts
Accounts (AC1) → Transfer (AC3) or Add: "HDFC to Indian Bank 5000" → preview shows a transfer → Save. It does not count as spending.

## J11 Balance check
Accounts (AC1) → Balance check (AC4) → type the real balance shown by the bank → app shows the difference → **Record ₹X as unlogged** or fix an entry → balance matches.

## J12 Amazon Pay reward and spend
Add: "reward 25 amazon pay" → recorded as reward income in the wallet. Spending: "recharge 399 from amazon pay" → expense taken from that balance.

## J13 Backup and restore
Settings → Backup and restore (S4) → Export file → saved to the phone/Drive. Restore: choose the file → preview what will be replaced → confirm.

## J14 First-run setup
Welcome (O1) → add accounts and opening balances (O2) → add commitments with amounts and due days (O3) → turn voice on or off (O4) → Home.

## J15 From a notification
Phone alert or bell (H2) → "Seettu due in 4 days" → opens Upcoming (U1) at that item → J7.

## J16 Fixing a mistake
Entries (E1) → tap an entry (E2) → edit or delete → Undo available in a toast.

## J17 Import from a spreadsheet (Proposed)
Settings → Import data (IM1) → Choose a file (CSV or Excel) → Match columns (IM2, most already filled in from the headings) → Match accounts, categories and types (IM3) → Check (IM4: ready, duplicates, needs attention; fix or skip problem rows) → Import → Result (IM5) with View entries and Undo this import. Nothing is saved until Import is pressed.

## Screen flow overview
```
First run ─> Home ─┬─> Notifications ─> Upcoming
                   ├─> Settings ─> sub-screens
                   ├─> Upcoming ─> Mark paid ─> Seettu detail
                   ├─> Accounts ─> Transfer / Balance check
                   └─> Emergency fund
Add (sheet) ─> Edit item / New category / Voice
Entries ─> Entry detail      People ─> Person detail      Insights ─> Category detail
```
