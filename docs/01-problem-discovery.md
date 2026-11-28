# 01 – Problem Discovery

Status: complete (pending user confirmation). Figures are approximate, as stated by the user.

## Context
- Single user, Android phone (Chrome), phone is the primary device.
- Accounts: HDFC Bank (salary lands here), Indian Bank (most day-to-day transactions), cash.
- Income: fixed salary (amount not yet shared), occasional money from family/others, some cash.
- Free money after fixed commitments: ~₹4,000–5,000 / month.
- Savings: none yet. Wants to save ₹2,000–₹5,000 / month.

## Pain points (user's words, condensed)
1. Short of cash by the 20th; cannot tell where the money went.
2. Money is spread over HDFC, Indian Bank and cash; real total is never known.
3. Plans to save but only learns at month-end whether it happened.
4. Tried money-manager apps: forgot to log payments, forgot rotational money, forgot money lent to people.
5. SMS parsing was tried and did not work: SMS says how much, not what it was for.

## Desired capture experience
- Type a sentence: "200 rs for crackers".
- Speak several at once: "20 rs for tea, 100 for petrol" -> separate, correct entries.
- New category created automatically when nothing fits (proposed: suggest + one-tap confirm to avoid duplicate categories).

## Fixed monthly commitments
| Item | Amount | Notes |
|---|---|---|
| Rent | ~₹6,500 | Fixed |
| Mobile EMI | ₹4,600 | Fixed, ends on a date |
| Recharges | ~₹1,000 | Self, mother, DTH, sometimes father; variable |
| Seettu (chit fund) | user's share ₹8–13K | Total instalment ₹19–25K, varies monthly; run by someone else |
| Sangam money for father | ~₹5,000 | Lent to father (sometimes) |

Own-share fixed commitments ≈ ₹20,000–25,000 / month.

## Non-expense money movements (the reason generic apps fail)
- **Seettu**: user's own savings. Father's contribution to the instalment is a **gift** (family support), not a loan. Payout is entirely the user's. Instalments count as savings, payout is savings returning (not income).
- **Pass-through money**: family sends money, user pays Sangam/EMI on their behalf. Can be a mix (family + own money), user-paid-first-then-reimbursed, or leftover/shortfall.
- **Lending**: needs "who owes me how much", reminders after a while or on a set date, partial repayments, and a view of how much of the user's money is sitting with other people. No interest tracking.
- **Transfers** between HDFC, Indian Bank and cash must never count as spending.

## Constraints and preferences
- Data stays on the phone for now, with export and backup. May move to a free database later (design must allow it).
- No paid services or subscriptions.
- Privacy, accuracy and simplicity first.

## Open items (not blocking Step 2)
- Salary amount and date.
- Opening balances (HDFC, Indian Bank, cash).
- Which current expenses the user already suspects are unnecessary.
- Reminder channel (in-app only vs. Android notifications).
