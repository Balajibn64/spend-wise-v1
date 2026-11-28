# Product Brief

Status key: **Approved** = you confirmed it. **Proposed** = my suggestion, not yet approved.
Source: carried over from `docs/01–06` (discovery, problem statement, requirements, feature plan, architecture, UI/UX).

## Vision (Approved)
A simple, minimal, professional, phone-first money app for one person, built around the user's real financial life: two bank accounts, cash, an Amazon Pay wallet, a monthly seettu, family money passing through, and money lent to people.

## Core problem (Approved)
Most of the user's income is already committed to fixed payments (rent, mobile EMI, seettu, recharges), leaving about ₹4,000–5,000 free each month. Money moves through two banks, cash, a wallet, family, and other people, and much of that movement is not spending. Existing apps fail because logging takes too much effort, so entries are forgotten, and because they cannot represent money that is not an expense. The user cannot see where money went, does not know how much is really spendable, forgets lent money, and has not been able to start saving.

## User (Approved)
One person, Android phone with Chrome, enters data on the phone. Salary lands in HDFC; day-to-day transactions happen in Indian Bank; some cash. English and Indian number formats. Voice entry wanted.

## Goals (Approved)
1. Log a normal expense in under 10 seconds, by typing or speaking one sentence, even several items at once.
2. Always show real **safe-to-spend** money.
3. Record every kind of money movement correctly so spending numbers are not distorted.
4. Never lose track of lent money or pending reimbursements.
5. Make saving visible during the month. First milestone: a ₹10,000 starter fund.

## Design personality
- Simple, clean, modern, professional (Approved, user's words: "not an AI generated website").
- Light and dark themes (Approved, from the design brief).
- Minimal, little clutter, no excess gradients or animation (Approved, from the design brief).
- Specific look (chalk/ink/ultramarine, Bricolage Grotesque + Instrument Sans, month line on Home): **Proposed**, shown only as an experiment in `design/mockups.html`.

## Platform and tools
- Mobile-first web app installed on an Android home screen (Approved, D13). Native wrap later only if needed.
- Figma as the final design workspace (Approved). Working method (Approved, decision 14): build in HTML first, import approved screens into Figma, add prototype links there. User is new to Figma, free plan; the Figma connector is not connected and is limited to a few calls a month.
- No application development until design is approved (Approved, from the design brief).

## Out of scope for now (Approved)
SMS reading, bank connections, receipt scanning, interest calculation, multiple users, investments, multi-currency.

## Open items
See `USER_REQUIREMENTS.md` section "To be discussed".
