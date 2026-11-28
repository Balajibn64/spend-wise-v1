# Design Decisions and Progress

## Design phase progress (update at the end of every session)
| Phase | Status |
|---|---|
| 1. Product Discovery | Complete. Product Brief approved by the user (2026-11-21) |
| 2. UX Research | Complete. Approved by the user (2026-11-21) |
| 3. Information Architecture | Complete. Approved by the user with navigation Option B (2026-11-21) |
| 4. Wireframing | Complete. Batches 1 and 2 approved (2026-11-23). The three 1.1 screens (PIN lock, trends, budgets) are not drawn yet |
| 5. Design System | Complete. Approved by the user (2026-11-23), including sharper style (21), new bottom bar (22), red/green amounts (23) and the import wireframes (`wireframes-3.html`) |
| 6. High-Fidelity UI | Complete (all three groups approved 2026-11-23). History: Group 1 approved (2026-11-23): Home, Add, Edit item, Upcoming, Seettu sheet, People, Person, Entries, Insights (`hifi-1.html`). Group 2 approved (2026-11-23, `hifi-2.html`): Accounts, Account detail, Transfer, Balance check, Add account, Emergency fund, Commitment edit, Seettu detail, New category, Listening, Entry detail, Category detail, Add repayment. Group 3 drafted (`hifi-3.html`), awaiting approval: Alerts, Settings and sub-screens, import (5), first run (4), empty and error states. The older `mockups.html` is superseded |
| 7. Interactive Prototyping | Draft built, awaiting approval: tappable HTML prototype (`prototype.html`) with 12 tested journeys (see `DESIGN_VALIDATION.md`), and step-by-step Figma instructions (`FIGMA_STEPS.md`). Figma prototype itself is for the user to build |
| 8. Design Validation | Not started |

Rule: each phase is presented for approval before the next one starts. No application development until design is approved.

## Decisions
| # | Decision | Status |
|---|---|---|
| 1 | Phone-first web app installed on Android; native wrap only if notification reminders are missed | Approved |
| 2 | Data on the phone only, with export and backup | Approved |
| 3 | No SMS parsing | Approved |
| 4 | Entry types: expense, income, family support, reward, pass-through, lending, repayment, transfer, seettu instalment, seettu payout | Approved |
| 5 | Voice entry via Chrome, with settings switch | Approved |
| 6 | Money shown in rupees only, Indian number grouping | Approved |
| 7 | Amazon Pay is a wallet account; rewards are their own entry type | Approved |
| 8 | Seettu paid monthly, payout by draw or bid, no predicted payout date | Approved |
| 9 | Seettu net position (paid minus payout) decides what counts as savings | Proposed |
| 10 | Light and dark themes | Approved (design brief) |
| 11 | Visual style: chalk/ink/ultramarine, Bricolage Grotesque + Instrument Sans, plain lists, month line on Home | Proposed (exploration only) |
| 12 | Bottom navigation: Home, People, Add, Upcoming, More | Proposed |
| 13 | Earlier hi-fi mockups were made before wireframes and a design system; treated as reference, not approved design | Noted |

| 14 | Workflow: designs are built as HTML (wireframes, design system, hi-fi screens, tappable on the phone). Approved screens are then brought into Figma (plugin import to be tested on one screen first) and the user adds prototype links with step-by-step guidance. User is new to Figma, on the free plan, whose MCP connector is limited to a few calls a month | Approved |
| 15 | The emergency fund and the starter fund are the same goal, named "Emergency fund", first target ₹10,000 | Approved |
| 16 | The analytics screen is built around one question: where did the money go this month (category breakdown, biggest first, excluding transfers, seettu, pass-through and lending) | Approved |
| 17 | Four notification types wanted (due soon, owed or reminder date, nothing logged today, low safe-to-spend). Design includes a Notifications screen and settings for them. Open for the later build decision: a plain web app cannot reliably send these while closed, so a native Android wrap may be needed (revisit decision D13 at architecture time; does not change the screen designs) | Events Approved; platform consequence Proposed |
| 18 | Navigation is Option B: bottom bar Home, Entries, ＋Add, People, Insights; no More drawer; bell and gear on Home; Upcoming, Accounts and Emergency fund open from Home. Supersedes decision 12 | Approved |
| 19 | Categories have subcategories (requirement approved). Two levels only, entries may sit directly under a main category, and a main category's total includes its subcategories. Affects A1, A2, A3, E1, I1, I2 and S2 wireframes (updated) | Approved, including the two-level limit and the starter list (Food: Snacks, Groceries, Tea, Eating out; Transport: Petrol, Auto and bus; Bills: Mobile, Recharges, Electricity; Festival; Health; Shopping; Other) |
| 20 | Money added to the Emergency fund stays in its bank account but is set aside: safe-to-spend subtracts it, and Home says how much is set aside | Approved |
| 21 | Design system component style is sharper and tighter: radii 4–8 (Add button 12, sheet 16), gutter 16, section gap 24, row padding 10, tap targets 44px, display 52px and title 28px. Pill shapes only for switches | Requested by the user; revised draft awaiting approval |
| 22 | Bottom navigation bar restyled: soft block behind a tinted icon plus colour and semibold label for the selected item, raised 56px Add button with a ring, 64px bar, always-visible labels | Requested by the user; revised draft awaiting approval |
| 23 | Amount colours follow money apps: red for spending, green for income and savings (income, rewards, family support, seettu instalments, money set aside). Transfers, balances and people balances stay in the normal text colour. Every coloured amount also has a sign and label. Supersedes the earlier "green = owed to you, red = held for others" | Requested by the user; the neutral people balances and seettu-as-green are my proposals within it |
| 24 | Import: any Excel or CSV file, with the user matching columns, accounts and categories; lives under Settings › Import data (5 steps, wireframes in `wireframes-3.html`). Duplicates skipped by default, whole import can be undone. A Money Manager preset only if its format is confirmed | Requirement Approved; MVP placement, duplicate rule and undo are Proposed |
| 25 | Imported history does not change today's account balances: each account's starting balance is adjusted, and Undo restores it | Approved |
| 26 | Compact professional size scale: safe-to-spend 36px, screen titles 22px, section titles 16px, body 14px, secondary 13px, smallest 12px; buttons and fields 40px, small buttons 36px, chips 28px, rows 44px, bottom bar 58px. Controls keep a 44px tap area through invisible padding. Supersedes the larger sizes in decisions 21 and 22 | Requested by the user (sizes looked too big); revised draft awaiting approval |
| 27 | The Amazon Pay balance is shown separately and is left out of the "all your money" total (₹17,990 = HDFC ₹14,200 + Indian Bank ₹3,150 + Cash ₹640). Applied on Home, Accounts and the wireframes | Requested by the user |
| 28 | Safe-to-spend also leaves out the Amazon Pay balance (it can only pay for Amazon purchases and bills). Safe-to-spend is now ₹990 = ₹17,990 bank and cash − ₹11,000 due − ₹3,000 held for Father − ₹3,000 set aside. Supersedes decision D11 on this point. The sample figure is below the ₹1,000 low-balance alert threshold, so that alert would show | Approved |

Full earlier log: `docs/decision-log.md` (D1–D13).
