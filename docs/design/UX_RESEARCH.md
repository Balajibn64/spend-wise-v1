# UX Research (Phase 2) – DRAFT, awaiting user approval

Status key: everything below is **Proposed** until approved.

## How this research was done, and its limits
Desk research on 8 reference areas: store listings, user reviews, design critiques and blog posts, found on 2026-11-21. I did **not** install or hands-on test the apps, and I have not seen their screens. Store listings are the makers' own claims, and several critiques are student case studies or opinion, not usability testing. Where a detail could not be confirmed, it says so. If you want to check anything yourself, installing two or three of these apps and screenshotting them would strengthen this phase.

## Reference collection

### 1. Khatabook and OkCredit: the People ledger
- **What they do:** a per-person ledger of who owes whom how much, with payment reminders and reports. OkCredit pitches "record the credit, send a reminder, get paid."
- **Take:** one running balance per person; the reminder is part of the ledger, not a separate feature.
- **Avoid:** features aimed at shopkeepers (sending SMS to customers, business reports).
- **Not confirmed:** how either app records partial repayments. The listings did not say. Our design must handle them anyway (decision from discovery).
- Sources: [Khatabook](https://apps.apple.com/us/app/id6633420817), [OkCredit](https://apps.apple.com/in/app/okcredit-udhar-bahi-khata/id1488748286), [OkCredit udhari page](https://okcredit.in/udhari-app).

### 2. Splitwise: "who owes whom" at a glance
- **What it does:** a dashboard total of what you owe and are owed, running balances, and a "Settle up" action that updates balances immediately.
- **Take:** one clear total for money owed and one for money you owe, with the settle action next to the person.
- **Avoid (from user complaints):** confusing jargon such as "you borrowed / you lent" and "settle all balances"; no way to undo a settlement that was recorded wrongly. We will use plain sentences ("Ravi owes you ₹2,000") and an undo.
- Sources: [App Store listing](https://apps.apple.com/us/app/splitwise/id458023433), [TechRadar](https://techradar.com/computing/websites-apps/this-free-bill-splitting-app-has-made-settling-my-shared-expenses-a-breeze).

### 3. Simplifi and PocketGuard: "left to spend"
- **What they do:** Simplifi subtracts bills, scheduled transfers and goals from income to show what is left to spend. PocketGuard shows a real-time "Leftover" number on the home screen.
- **Take:** this is the same idea as our **safe-to-spend** as the hero number on Home. It confirms the choice.
- **Avoid:** Monarch and Copilot lead with net worth and many tabs (accounts, transactions, cash flow, budget, recurring). Net worth is not your problem, and the tab count is too heavy for quick use.
- Sources: [Quicken Simplifi vs Monarch](https://www.quicken.com/lp/simplifi-vs-monarch), [Engadget best budgeting apps](https://www.engadget.com/best-budgeting-apps-120036303.html).

### 4. Cashew: simple, quick, budget-focused
- **What it does:** manual entry described by reviewers as quick, visual budgets, charts, subscription tracking, clean interface that does not overwhelm, a home-screen heatmap widget. It is open source.
- **Take:** speed and restraint; budgets over custom periods.
- **Noted requests:** a quick-access widget and CSV/Excel export. Export is already planned. A real home-screen widget is not possible for a web app; the substitute is a long-press shortcut on the app icon.
- Sources: [App Store listing](https://apps.apple.com/app/id6463662930), [AlternativeTo](https://alternativeto.net/software/cashew--expense-budget-tracker/about).

### 5. Voice and natural-language expense apps (VoiceSpend, SpendMind, CashVoice, dimeright)
- **Pattern:** speak or type, the app extracts amount and category, you **review**, then confirm. VoiceSpend lets you log several expenses in one recording. Some apps skip the review and save instantly.
- **Take:** review-before-save and several items per recording, which match our approved design. Typing stays equal to voice.
- **Avoid:** instant saving without review (errors go unnoticed); paywalled voice (SpendMind caps free users at 10 recordings). Our voice is free by design.
- These are store-listing claims, not independent reviews.
- Sources: [VoiceSpend](https://apps.apple.com/app/id6761558119), [SpendMind](https://apps.apple.com/ms/app/id6754249390), [CashVoice](https://apps.apple.com/app/id6756530876).

### 6. Money Manager (Realbyte): the kind of app you already tried
- **What reviews say:** mixed (about 60% positive, 40% negative in one analysis); praised for many views, criticised for a learning curve, very small fonts, and paid sync. Reviews do not mention anything that helps with forgotten entries, which was your core problem.
- **Take:** nothing structural.
- **Avoid:** complexity and small text. This supports an in-app text-size setting.
- Sources: [Justuseapp analysis](https://justuseapp.com/en/app/560481810/haushaltsbuch-money-manager/reviews), [unitQ scorecard](https://unitq.com/unitq-scorecards/moneymanagerfree).

### 7. Google Pay and PhonePe: apps you use daily
- **Google Pay** cut its bottom bar from three tabs to two and keeps a raised "New payment" as the primary action. **PhonePe** redesigned in 2025 to group icons and reduce clutter, but a critique reports users were unhappy with the change. A 2021 critique of PhonePe found five bottom tabs too many and recommended 2–3 levels of navigation.
- **Take:** one clearly raised primary action (our Add button); fewer, grouped destinations.
- **Avoid:** reshuffling navigation after people have learned it. Our bottom bar should be settled in Phase 3 and then stay stable.
- Sources: [9to5Google on Google Pay two tabs](https://9to5google.com/2023/08/07/gpay-two-tabs-redesign/), [PhonePe design blog](https://design.phonepe.com/stories/behind-phonepe-redesign), [Pratt critique of PhonePe](https://ixd.prattsi.org/2021/02/design-critique-phonepe-mobile-app/).

### 8. Chit-fund apps (Chitto, DICHIT, BCEE and others)
- **What they do:** show monthly contributions, amount paid, pending balance, next due date, history, and for operator-run chits the auctions. BCEE is offline-first and includes a lucky-draw wheel.
- **Take:** per-chit view of paid, pending and next due date.
- **Avoid:** auction and bidding features; those belong to chit operators, not to you as a member.
- **Gap:** none of these treat a chit as part of a personal budget, with a family-funded share and a net position after the payout. That part of our design is original.
- Sources: [Chitto](https://apps.apple.com/us/app/chitto/id6755098950), [DICHIT](https://apps.apple.com/kr/app/id6770840206), [BCEE](https://play.google.com/store/apps/details?id=com.bcee.app).

## What the research suggests for our design
| # | Finding | Applies to |
|---|---|---|
| 1 | "Left to spend" as the hero number is a proven pattern | Home (confirms safe-to-spend) |
| 2 | Do not lead with net worth; keep tabs few | Navigation |
| 3 | Review before save, several items per sentence, typing as good as voice | Add screen |
| 4 | Plain-language balances with an undo for settlements | People |
| 5 | One raised primary action, few destinations, then keep navigation stable | Navigation (re-examine 5 bottom items in Phase 3) |
| 6 | Text size matters; small fonts are a known complaint | Accessibility: in-app text-size setting, plus phone font scaling |
| 7 | CSV export is a common request; home-screen widgets are wanted | Export (planned); long-press shortcut instead of a widget |
| 8 | No reference handles pass-through money, the seettu net position, or reward income | Original design work in Phases 3–4 |

## Open questions for Phase 3
- Should the bottom bar stay at five items or shrink to four, with Upcoming moving under Home or More?
- Where does the Notifications screen live?
