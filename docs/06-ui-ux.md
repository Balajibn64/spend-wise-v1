# 06 – UI/UX Design (DRAFT – awaiting user review)

## Design principles
- **Phone first, one hand.** Main actions sit in the bottom half of the screen.
- **Entry is one tap away.** The app opens ready to type or speak.
- **Rupees everywhere**, lakh grouping (₹1,00,000), no ₹200.00 style decimals.
- **One number matters most:** safe-to-spend, at the top of Home.
- **Never save without a preview.** The parser can be wrong, so confirm first.
- Large touch targets, light and dark theme following the phone, plain words ("You are holding ₹3,000 for Father", not "negative balance").

## Navigation
Bottom bar with five items:
**Home · People · ＋ Add (centre, larger) · Upcoming · More**
More holds Accounts, Reports, Savings goal and Settings.

## Screens

### 1. Add (the most important screen)
```
┌──────────────────────────────┐
│  Add                      ✕  │
│ ┌──────────────────────────┐ │
│ │ 20 rs for tea, 100 for   │ │
│ │ petrol                   │ │
│ └──────────────────────────┘ │
│   [ 🎤 Speak ]    [ Parse ]  │
│                              │
│ ₹20   Tea        [Food]      │
│       Indian Bank · Today    │
│ ₹100  Petrol     [Transport] │
│       Indian Bank · Today    │
│ ₹200  Crackers  [＋New: Crackers]│
│       Cash · Today           │
│                              │
│ [ Save all (3) ]             │
└──────────────────────────────┘
```
- Parsing runs as you type or after you stop speaking.
- Each row is editable: tap amount, name, category, account, date or type.
- A **new category** shows as a highlighted chip: tap to accept or pick an existing one.
- Special sentences switch the row's shape: "lent Ravi 500" (person row), "father sent 3000" (pass-through in), "HDFC to Indian Bank 5000" (transfer), "EMI 4600 family 3000" (split).
- Below the box: **recent items and quick chips** (Tea, Petrol, Recharge) that fill in with one tap.
- Default account is the one set in Settings (Indian Bank), and can be changed per row or by saying "cash" / "from HDFC".

### 2. Home
```
┌──────────────────────────────┐
│ Safe to spend                │
│ ₹3,850                       │
│ after ₹X still due this month│
│                              │
│ HDFC ₹.. | Indian ₹.. | Cash ₹..│
│ Amazon Pay ₹..               │
│                              │
│ Due soon                     │
│  Rent ₹6,500 · 5th           │
│  Mobile EMI ₹4,600 · 10th    │
│                              │
│ With others                  │
│  Owed to you ₹5,000          │
│  You hold for others ₹3,000  │
│                              │
│ Savings: ₹3,000 of ₹10,000   │
│ ▓▓▓▓░░░░░░                   │
│                              │
│ This month: In ₹.. Spent ₹.. │
│ [ Check a balance ]          │
└──────────────────────────────┘
```
- The safe-to-spend number turns amber, then red, as it nears zero.
- A gentle nudge appears when no entry was added for a day, or a balance has not been checked in two weeks.

### 3. People
- List of people with plain-language balances ("Ravi owes you ₹2,000", "You hold ₹3,000 for Father"). Overdue ones come first.
- Person screen: timeline of lend / repay / pass-through entries, buttons **Add repayment** and **Set reminder**, and partial repayments update the total immediately.

### 4. Upcoming
- Commitments sorted by due date, with the days left.
- Tap one: **Mark paid**. Fixed amounts confirm in one tap; variable ones (seettu, recharges) ask for this month's amount and, for seettu, how much family sent.
- Shows remaining instalments for the EMI.

### 5. Accounts (under More)
- Balance per account, **Transfer**, and **Check balance**: type the real balance, the app shows the difference and offers to record "unlogged ₹X".

### 6. Reports (under More)
- Month switcher, income / spent / saved, category breakdown as simple bars, and the "could skip" total once that feature exists (1.1).

### 7. Savings goal (under More)
- Goal name, target (₹10,000 proposed), progress bar, monthly savings target (₹2,000–₹5,000).

### 8. Settings (under More)
- Voice on/off, default account, categories, backup: **Export**, **Import / restore**, backup reminder day, and the last backup date.

## Key workflows
- **Quick spend:** open app → type or speak → check preview → Save. Target under 10 seconds.
- **Family sends money for a payment:** type "father sent 3000" → later mark the EMI paid with "family 3000".
- **Lend:** "lent Ravi 500" → Ravi appears in People with a reminder prompt.
- **Month start:** Upcoming shows what's due, Home shows what's left.

## Seettu on screen (proposal)
- Seettu has its own card in Upcoming and Reports: instalments paid, payout received (if any), and instalments remaining.
- Before the payout, the money paid in is shown as **"Seettu savings ₹X"**. It's kept separate from the ₹10,000 starter fund, so the two don't mix.
- When the payout arrives, the app asks how much of it to move into the starter fund and how much to keep for spending.
- **The instalment is paid every month**, whether or not the payout has come. It is a permanent monthly item in Upcoming (variable amount, asked each month) with no end date until the seettu finishes. The payout is a separate one-time entry.
- **Seettu net position** (proposed) = total instalments paid - payout received. Positive: "in seettu ₹X", counted as savings. Negative (after the payout, while instalments continue): "still to put in ₹X", not counted as savings, so the app never shows savings you've already spent.
- **Decided (D12):** the payout month is decided by a draw or bid, so it can't be predicted. The app shows no expected payout date. It records the payout when it happens, and the user can optionally note "won this month" on that month's instalment.

## Accessibility and polish
- Minimum 48 px tap targets, readable contrast, text scales with the phone's font setting.
- Empty states say what to do ("No entries yet. Type 'tea 20'").
- Undo for the last save and for deletes.

## Visual design (see `design/mockups.html`)
Goal from the user: simple, clean, modern, not a generic template look.
- **Colour:** chalk `#F6F7F4` background, ink `#12211C` text, one action colour ultramarine `#2338C8`. Superseded by `design/DESIGN_SYSTEM.md`: green is income and savings, red is spending, amber is due or new, and people balances use the normal text colour.
- **Type:** Bricolage Grotesque for large figures and headings, Instrument Sans for everything else. Tabular numerals so amounts line up. Fonts will be bundled in the app for offline use.
- **Structure:** plain lists with thin dividers instead of boxed cards; one large rounded element per screen (the Add button, the entry box).
- **Signature element:** the **month line** on Home: a thin track across the month, a marker for today, and a dot on each payment date. It shows when money leaves, not only how much.
- **Avoided on purpose:** all-caps labels, arrows on buttons, gradients, a shadow on everything.
- **Not yet designed:** dark theme, More menu, Accounts, Reports, Savings goal, Settings, and the person detail screen.
