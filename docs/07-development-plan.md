# 07 – Development Plan

Decision (2026-11-23): the user reviewed the interactive prototype, judged the design good, and asked to build the app directly. Design Phase 8 (formal validation) and the Figma file are skipped for now; validation continues informally as screens are built, checked against `docs/design/` (the approved screens, `tokens.json`, `prototype.html`).

Stack as approved in `05-architecture.md`: React + TypeScript + Vite, installable PWA, Dexie over IndexedDB, own rule-based sentence parser, Vitest for tests. No backend.

## Structure
```
src/domain/   pure functions: money, ledger rules, parser, formatting   (unit tested, no browser code)
src/data/     repository interface + Dexie implementation, backup, import
src/ui/       screens, components, theme (design tokens)
tests/        or *.test.ts next to the code
```

## Milestones
| # | Milestone | Done when |
|---|---|---|
| M0 | Scaffold | App builds and runs, tests run, design tokens and fonts in place, installable shell with the bottom bar and light/dark theme |
| M1 | Money rules and parser | Domain code tested: rupee formatting, account balances, people balances, spending and savings, safe-to-spend, recurring due logic, sentence parser (several items, voice-style text, categories, accounts) |
| M2 | Data layer | Dexie schema, repository, first-run seed, export and restore of the full backup |
| M3 | Capture and accounts | Home, Add (type, preview, save, undo), Entries, Accounts, Transfer, Balance check |
| M4 | Commitments and people | Upcoming, mark paid, seettu instalment, People ledger, repayments, Emergency fund, Insights |
| M5 | Everything else | Voice, Settings (theme, text size, reminders, categories), Alerts, backup UI, import wizard, first-run |
| M6 | Release | Offline PWA, icons, deploy to free static hosting, backup guidance |

Each milestone is shown to the user working before the next starts.

## Testing approach
- Domain rules: unit tests with the figures from the design (for example safe to spend ₹990 from ₹17,990 − ₹11,000 − ₹3,000 − ₹3,000).
- Data layer: integration tests against an in-memory IndexedDB.
- Screens: component tests for the main flows, mirroring the prototype's journeys T1–T12.
