# Before/after screenshots: skipped

The screenshot comparison was skipped (DECISIONS.md #7). Taking them automatically needs browser automation, which means a new dependency such as `@playwright/test`, and the owner's browser wasn't to be driven. Tests and the manual QA list in `../CHANGELOG.md` cover the changes instead.

## Making them by hand

1. **Before:** `git checkout 0cb7203` (the audit commit, before any change), then `npm ci` and `npm run dev`.
2. **After:** `git checkout ui-audit-optimizations`, then `npm ci` and `npm run dev`.
3. Without a `.env` the app runs in demo mode, which needs no database. For admin pages, sign in with any email and a 6-character password. Use the same demo data for both runs: clear site data, or use "Reset the demo standings" as an admin.
4. Use the browser's device toolbar for the widths and its own "Capture screenshot" (Chrome DevTools: Ctrl+Shift+P, "Capture full size screenshot"). Name the files `<page>-<width>-before.png` / `-after.png` and put them in this folder.

## Pages and widths

| Page | 375 px | 1280 px | 1920 x 1080 |
|---|---|---|---|
| `/` leaderboard (signed out, then signed in) | yes | yes | |
| `/?tab=results` (after: `&week=N`) | yes | yes | |
| `/?tab=pairs` (during a Fixed Pairing break) | yes | yes | |
| RSVP dock and "Who's playing" sheet, open and full | yes | | |
| Sign-in dialog, profile dialog | yes | yes | |
| `/rules` | yes | yes | |
| `/events/<date>/courts` (published board) | yes | yes | |
| `/events/<date>/courts?tv=1` (before: same URL; after: also `/courts?tv=1`) | | | yes |
| `/admin` dashboard | yes | yes | |
| `/admin/event` (result entry, RSVP list, pair teams) | yes | yes | |
| `/admin/results` | yes | yes | |
| `/admin/players` (with a dialog open) | yes | yes | |
| `/admin/courts` (draft board, a player selected) | yes | yes | |
| `/admin/setup` | yes | yes | |
| An unknown path, e.g. `/nope` (before: the leaderboard) | yes | | |

Court boards need a database (no demo board data). Use staging for those, with the same run date for before and after.
