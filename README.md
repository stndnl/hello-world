# Fasting

A simple personal fasting tracker for iPhone. Log fasts, mark cheat days and see totals over time. No account, no server, no tracking: all data stays on the phone.

It is a Progressive Web App (plain HTML, CSS and JavaScript, no build step), so it installs to the home screen and works offline.

## Install on iPhone

1. Open the app's address (for example `https://stndnl.github.io/hello-world/`) in Chrome or Safari.
2. Tap **Share**, then **Add to Home Screen**.
3. From now on, always open it from the home screen icon. The home screen app keeps its own storage, separate from a normal browser tab.

## Publish with GitHub Pages

In the repository on GitHub: **Settings → Pages → Build and deployment**, set Source to *Deploy from a branch*, pick the `main` branch and the `/ (root)` folder, and save. After a minute the app is live at `https://<username>.github.io/<repo>/`.

## Backups

Settings (gear icon on the Timer) → **Export as CSV** opens the share sheet, so the file can go to Files or email. **Import from CSV** restores such a file, replacing what is on the phone.

CSV columns: `type` (fast or cheat), `start`, `end`, `duration_hours`, `target_hours`, `date`. Times are ISO 8601 in UTC; `date` is the local day the fast ended on.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page shell |
| `css/app.css` | Styles, light and dark mode |
| `js/strings.js` | All interface text, in one place for translation |
| `js/db.js` | IndexedDB storage |
| `js/app.js` | Screens, rules, stats, CSV export and import |
| `sw.js` | Offline cache (bump `VERSION` when adding files) |
| `manifest.webmanifest`, `icons/` | Home screen name and icons |

To add Slovak, copy the `en` block in `js/strings.js` to `sk`, translate it, and set `LANG = 'sk'`.

## Rules the app follows

- One fast runs at a time; fasts cannot overlap or end before they start.
- A fast counts on the day it **ends**.
- Fasts under 1 hour ask "Save or discard?" to catch accidental taps.
- Cheat days are only recorded; they never reset or reduce anything.
- Stats count completed fasts only.
