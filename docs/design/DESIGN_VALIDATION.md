# Design Validation

Status: Phase 8 (final validation) **not started**. Below are the Phase 4 wireframe checks, done before any visual styling.

## Phase 4 check: wireframe batch 1 (`wireframes.html`)
Screens covered: H1 Home, A1 Add, A2 Edit item, U1 Upcoming, U2 Seettu sheet, P1 People, P2 Person detail, E1 Entries, I1 Insights. This is a desk walkthrough of the approved flows against the wireframes. It is not testing with real users.

### Taps to complete the main jobs
| Flow | Steps | Taps (excluding typing) |
|---|---|---|
| J1 Quick spend | ＋ → type → Save | 2 |
| J2 Voice, several items | ＋ → Speak → speak → Save | 3 |
| J7 Monthly seettu | Home → seettu row → enter total and family amount → Save | 2 |
| J9 Fixed payment (rent) | Home or Upcoming → Mark paid | 1–2 |
| J6 Partial repayment | People → Ravi → Add repayment → amount → Save | 3 |
| J11 Balance check | Home → Accounts → Balance check → type → Record | 3 |
| J16 Fix a mistake | Entries → entry → edit → Save | 3 |
All meet the goal of logging an ordinary expense in under 10 seconds (J1, J2).

### Findings
| # | Finding | Action |
|---|---|---|
| 1 | The same person (Ravi) appeared twice on People, under "Needs a reminder" and "Everyone". Confusing | Fixed: the second list is now "Everyone else" and leaves out anyone already shown |
| 2 | Home is long; "With other people" and "Emergency fund" sit below the first screen | Accepted: the first screen answers "how much can I spend", and the rest is a short scroll |
| 3 | Upcoming is one level deeper in Option B | Accepted: Home shows the month line and the two nearest dues; seettu opens straight to its amount sheet |
| 4 | Type dropdown in A2 hides rare types (lend, reward, transfer) | Accepted; typing the sentence (for example "lent Ravi 500") remains the fast path |
| 5 | Colour is not used to carry meaning yet, so the plain-language wording must carry it ("Ravi owes you") | Carry into Phase 5: colour is a second signal, never the only one |

## Phase 4 check: wireframe batch 2 (`wireframes-2.html`)
26 more wireframes: AC1–AC5 (Accounts, detail, Transfer, Balance check, Add account), SV1 Emergency fund, U3 and U4 (Commitment edit, Seettu detail), A3 and A4 (New category, Listening), E2 Entry detail, I2 Category detail, P3 Add repayment, H2 Notifications, H3 and S1–S5 Settings, O1–O4 first run, X1 and X2 empty and error states. Together with batch 1, **every MVP screen now has a wireframe.** Not drawn: the 1.1 screens (S6 PIN lock, I3 Trends, I4 Budgets).

| # | Finding | Action |
|---|---|---|
| 6 | The seettu figures differed between the sheet (U2) and the detail screen (U4) | Fixed: both use ₹1,40,000 after 7 instalments of ₹20,000 (your own ₹63,000 plus family support ₹77,000) |
| 7 | When money is "added" to the Emergency fund, it still sits in a bank account. Should safe-to-spend subtract it? | **Resolved by the user: yes, subtract it** (decision 20). Home and the Emergency fund screen now state it; sample safe-to-spend became ₹1,170, then ₹990 once Amazon Pay was left out (₹17,990 − ₹11,000 due − ₹3,000 held for Father − ₹3,000 set aside) |
| 8 | Sheets (A3, A4, AC3, P3, U2) all carry a visible Close and one main action | Consistent; no change |
| 9 | Settings is a flat list, one level deep; Reminders states the platform limit for phone alerts | Consistent with decision 17 |
| 10 | Empty and error messages each say what happened and what to do | Consistent; wording to be reviewed in Phase 8 |

## Phase 7 check: interactive prototype (`prototype.html`)
A working click-through of the design. It keeps its own sample data (nothing is saved) and recalculates figures as you act. I ran these journeys in the browser and the results matched:

| Test | What to do | Expected result (seen) |
|---|---|---|
| T1 Quick spend | Add, type "20 rs for tea, 100 for petrol, 200 for crackers", create the new category, Save | 3 entries found, "crackers" flagged as a new category, safe to spend falls from ₹990 to ₹670, toast with Undo |
| T2 Undo | Tap Undo on that toast | Safe to spend back to ₹990 |
| T3 Voice | Add, Speak, wait, Done | The sentence appears (scripted demo) and shows the same 3 entries |
| T4 Seettu | Home, Seettu, total ₹20,000, family ₹11,000, Save | Your share ₹9,000, "still to pay" falls from ₹11,000 to ₹1,000, safe to spend ₹1,990, seettu savings ₹1,60,000 |
| T5 Repayment | People, Ravi, Add repayment ₹500 | Ravi owes ₹1,500; cash rises by ₹500 |
| T6 Balance check | Accounts, Check a balance | "₹250 less in the bank"; Record fixes the Indian Bank balance |
| T7 Transfer | Accounts, Transfer ₹5,000 | HDFC −₹5,000, Indian Bank +₹5,000, safe to spend unchanged |
| T8 Mark paid | Upcoming, Recharges, Mark paid | Still to pay falls to ₹10,000 |
| T9 Delete | Entries, an entry, Delete | Entry removed, Undo bar shown |
| T10 Theme and text | Settings, Appearance | Dark and light switch instantly; 115% and 130% text sizes apply |
| T11 Import | Settings, Import data | The five steps in order |
| T12 First run | First run button, or Settings | The four setup screens, then Home |

**Not working in the prototype (shows "Not part of this prototype"):** editing an entry, set reminder, record payout, add money to the Emergency fund, add account, export and restore, category management, commitment editing, search and filters, and the import steps' real file reading.

**Finding:** a "Mark paid" on a fixed payment creates an entry, but deleting that entry does not un-pay the item. The real app must decide whether deleting a payment entry should reopen the due item (proposed: yes, with a confirmation).

## Phase 8 (to do later)
Screen-by-screen review, consistency, mobile layouts and accessibility (contrast, tap size, text scaling), both themes, and fixes.
