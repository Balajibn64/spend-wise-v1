# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One person who owns and uses the app: a salaried person in India who uses an Android phone with Chrome and enters everything on the phone. Money is tight (about ₹4,000–₹5,000 free each month after fixed payments) and spread over two bank accounts (salary lands in HDFC, daily use in Indian Bank), cash and an Amazon Pay rewards balance. They also run a monthly seettu (chit fund), receive family money that passes through them (for example for an EMI or a Sangam payment), and lend money to people. They have tried other money-manager apps and stopped because logging was effortful and the apps could not represent money that is not spending. Entry must be quick, often one sentence typed or spoken, several items at once.

## Product Purpose
Spend Wise shows how much money is safe to spend right now and makes recording what happened take seconds. It keeps money that is not spending (transfers between accounts, seettu instalments and payouts, money lent, family money passed through, rewards) out of spending totals, so numbers can be trusted. Success: the user logs everyday entries in under ten seconds, always sees one safe-to-spend figure, never loses track of money lent or held for others, and starts saving (first goal: a ₹10,000 Emergency fund).

## Positioning
A personal money manager built around one person's real money flows, not a generic expense tracker. The mechanism a neighbouring app could not truthfully copy: eight kinds of money movement with different effects on spending, balances, people and savings; a signed per-person balance for lending and family money; the Amazon Pay wallet kept apart from bank and cash; and a safe-to-spend figure that subtracts what is due, what is held for others and what is set aside.

## Operating Context
Used one-handed on a phone, in short moments, often offline. Data is stored only on the phone (IndexedDB) with manual backup and restore; there is no server, account or sync. Voice entry uses Chrome's speech recognition. Amounts are in rupees with Indian digit grouping (₹1,40,000). Past data can be imported from CSV or Excel (.xlsx), such as a Money Manager export, which leaves today's balances unchanged. Installed as a PWA on the Android home screen.

## Capabilities and Constraints
Built and working: typed and spoken entry with a preview before saving (sums such as "50 plus 70" and shares such as "Ravi paid 70" are understood; amount boxes have a calculator), accounts and transfers, balance check, recurring payments (rent, EMI, recharges, seettu) with due dates, the People ledger with partial repayments and reminders, Emergency fund (add, take out as spent or move back, choose the account it is kept in, edit the goal and monthly target), insights by category with subcategories, alerts, categories management, backup and restore, CSV export, import wizard, first-run setup, light and dark themes, text sizes 100/115/130%.
Constraints: React, TypeScript, Vite, Dexie; no backend; all business logic in `src/domain`, data in `src/data`, screens in `src/ui`. Business logic, data model and routes must not change in a redesign. Money colours are fixed by the user: red for spending, green for income and savings; people balances, transfers and account balances stay in the normal text colour. Amazon Pay is shown separately and left out of the bank-and-cash total and safe-to-spend. Not built: PIN lock, trends, per-category budgets, sync, phone notifications while the app is closed.
Terminology: "safe to spend", "set aside", "Emergency fund", "seettu", "held for", "owes you", "kept separate".

## Brand Commitments
Name: Spend Wise. No logo beyond a rupee mark app icon (sky #0B6F93 rounded square, white stroked ₹). The look is the sky header (decision D21): a sky-blue header band on every screen, white cards floating over it on a pale canvas, bold Urbanist figures, one solid sky action colour. The user's brief asks for simple, clean, modern, professional, and not an AI-generated look. Ivy Wallet (open-source Android money manager) is the named inspiration for the redesign, as inspiration and not a copy.

## Evidence on Hand
The product, requirements, architecture, wireframes and a design-system draft are documented in `docs/`. A tappable HTML prototype (`docs/design/prototype.html`) and 41 high-fidelity screens (`docs/design/hifi-*.html`) exist and are the current (pre-redesign) look. There are no customer quotes, reviews or usage data, and none must be invented. Sample data in the docs (₹17,990 bank and cash, safe to spend ₹990) is illustrative.

## Product Principles
1. Entry is the product: adding something must always be the fastest thing on any screen.
2. One number leads: safe to spend answers the user's main question before anything else.
3. Money that is not spending is never counted as spending, and the interface says so in plain words.
4. Words before colour: every colour on an amount also has a sign and a label.
5. Private and calm: no clutter, no nagging, data stays on the phone.

## Accessibility & Inclusion
Text must stay readable at 130% scale on a 360px-wide phone; WCAG AA contrast in both themes; tap targets of at least 44px; colour is never the only signal (red/green amounts also carry a sign and label); motion respects reduced-motion; screen-reader labels on icon buttons; works offline. The user may type in English with Indian number formats and may have family names in other scripts.
