# Spend Wise

A private, phone-first money manager. It records spending, income, savings, money lent to people, family money passed through you, a monthly seettu, and several accounts, and always shows **how much is safe to spend**. All data stays on your phone.

- **Fast entry:** type or speak "20 rs for tea, 100 for petrol" and get one entry per item, with a preview before saving.
- **Built for real money flows:** transfers, seettu, lending, family support and rewards are never counted as spending.
- **Private:** no server, no account, no analytics. Data lives in the browser (IndexedDB). Only the voice feature sends audio to Google while you speak (Chrome's speech recognition); it can be switched off.
- **Installable and offline:** a PWA you add to the Android home screen.

Design, requirements, architecture and every decision are in [`docs/`](docs/). The current visual design system is described in [`DESIGN.md`](DESIGN.md) (product context in [`PRODUCT.md`](PRODUCT.md)). Start with `docs/progress.md` and `docs/07-development-plan.md`.

## Requirements
Node.js 20 or newer and npm.

## Commands
```bash
npm install        # install dependencies
npm run dev        # start the dev server at http://localhost:5173
npm run check      # typecheck + lint + tests + production build
npm test           # tests only
npm run build      # production build into dist/
npm run preview    # serve the production build at http://localhost:4173
```

## Structure
```
src/domain/   pure rules: money, dates, ledger, recurring payments, sentence parser, validation  (unit tested)
src/data/     IndexedDB (Dexie) database, repository, backup and restore, spreadsheet import, logger
src/ui/       React screens, shared components, design tokens (styles.css)
docs/         product, design and engineering documents; docs/design holds the design system and prototype
```

## How the money rules work
Amounts are whole paise (integers). Balances and reports are always calculated from the entries, never stored. Each entry type changes accounts, people balances, spending and savings in a fixed way, described in `docs/05-architecture.md` and enforced by tests in `src/domain`.

## Backups
Because data lives only on the phone, use **Settings > Backup and restore** regularly. Restore replaces everything and checks the file first. **Import data** reads any CSV or Excel (.xlsx) file and leaves today's balances unchanged; an import can be undone.

## Deploying
See `docs/08-deployment.md`.

## Known limits
See "Remaining concerns" in `docs/08-deployment.md`.
