# 08 – Build, Deployment and Maintenance

## What was built
A static single-page app (React, TypeScript, Vite) with an offline service worker (PWA). There is no backend. Build output is the `dist/` folder.

## Build and check
```bash
npm install
npm run check      # typecheck, lint, 69 tests, production build
npm run preview    # try the production build locally on http://localhost:4173
```

## Hosting (free)
Any static host works. The app uses hash routing (`#/people`), so no server rewrite rules are needed.

**Cloudflare Pages (recommended).** Reads `public/_headers`, so the full set of security headers (Content-Security-Policy including `frame-ancestors`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) is applied.
1. Push the project to a Git repository and connect it in Cloudflare Pages, or upload `dist/` directly.
2. Build command `npm run build`, output directory `dist`, Node 20 or newer.

**GitHub Pages.** Cannot set response headers; the same Content-Security-Policy is also embedded in `index.html` as a meta tag, so the main protection still applies (`frame-ancestors` cannot be set by a meta tag). If the site is served from `https://name.github.io/spend-wise/`, build with `VITE_BASE=/spend-wise/ npm run build`.

HTTPS is required for installing the app and for the microphone; both hosts provide it.

## Installing on the phone
Open the site in Chrome on Android, then menu > **Install app** (or "Add to Home screen"). Long-press the icon for the **Add entry** shortcut. On first launch, complete the three setup steps.

## Updates
The service worker updates the app automatically on the next open after a new build is deployed. Data is not touched by updates. A database change would be a new `version(n)` block in `src/data/db.ts`; never edit version 1.

## Backups and data safety
- Data lives only in the browser. Chrome can clear it if storage runs low or site data is cleared. The app asks the browser to keep it (`navigator.storage.persist()`), but this is not guaranteed.
- Use **Settings > Backup and restore > Back up now** regularly (weekly reminder on Home). Keep the file somewhere safe (for example Google Drive). The backup is plain JSON and is not encrypted.
- Restore replaces everything after validating the file; a failed restore changes nothing.
- **Settings > About and your data** has "Erase all my data".

## Security notes
- No data leaves the device except audio during voice entry (Chrome's speech recognition, Google). It can be turned off.
- Content-Security-Policy: scripts, fonts, images and network calls are same-origin only; no inline scripts.
- No user-supplied text is ever written as HTML (React escapes it). CSV exports neutralise spreadsheet formulas.
- Backup and import files are size-limited and fully validated before anything is saved.
- The logger never records amounts, names or notes.

## Maintenance
- Update dependencies about monthly: `npm outdated`, then `npm run check`.
- `npm audit` currently reports 4 moderate findings, all in build-time tooling (`workbox-build` > `glob`/`minimatch`, pulled in by `vite-plugin-pwa`). They are not shipped to users. `npm audit --omit=dev` reports none for runtime code.
- TypeScript is pinned to 6.0.x because `typescript-eslint` does not yet support 7.x. Move to 7 when the linter does.

## Remaining concerns
1. **Alerts while the app is closed** (due soon, nothing logged today, low safe-to-spend) are shown only inside the app. A web app cannot schedule them reliably without a server. A native Android wrapper (Capacitor) would be needed (decision 17 / D13).
2. **Voice** uses Chrome's speech service. It was built to spec but could not be tested with a real microphone in the build environment; try it on the phone first.
3. **Excel import** supports `.xlsx` and CSV, not old `.xls` (the app says so). The real Money Manager export format was never confirmed; the column-matching step handles any layout.
4. **Data lives on one device.** There is no sync. A lost phone without a backup means lost data.
5. The backup file is not encrypted. An optional passphrase is a possible later addition.
6. No PIN lock yet (planned for 1.1). Anyone who can open the browser profile can open the app.
7. Version 1.1 items not built: per-category budgets, trends, the "could skip" flag, PIN lock.
8. Not verified: installation and use on a real Android phone, and the app under a real host's headers.
