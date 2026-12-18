# UI optimization pass: changelog

For the owner. Branch `ui-audit-optimizations`, commits after `0cb7203` (the audit itself) up to the review-fix and docs commits at the tip. Nothing is on `main` yet, so nothing is deployed.

## Summary

- **What changed:** the admin screens (result entry, event day, players, claims, dashboard) and the public site (leaderboard, results, Fixed Pairing tab, court board, RSVP dock, sign-in) were reworked for phones, keyboards and screen readers. Risky actions now ask first, and unsaved work is kept on the device.
- **What didn't change:** scoring and ranking, RSVP rules and timings (the 5 s cancel, cutoffs, limits), the database schema, RPCs, the data contract, and dependencies. No migration is needed.
- **How it was built:** shared building blocks first (B0), then three admin batches (B1-B3), then three public batches (B4, B5a, B5b), an integration pass, and fixes for what three independent reviewers found.
- **Checks:** `npx tsc -p tsconfig.app.json --noEmit` clean, `npm test` 98 files / 1067 tests, `npm run sync:functions -- --check` clean. `npm run build` was not run.
- **IDs:** `U-xx` are the audit's findings in `SUMMARY.md`. Source IDs (`WE-`, `AS-`, `A11Y-` …) are in the area reports. `RV-` are review findings in `review/`.

## Per batch

### B0: shared building blocks (U-09, U-29 UI part, U-30, U-31 part, U-44, U-45, U-46 part, U-48, U-49)
- One set of buttons (primary, secondary, quiet, and a **danger style that no longer looks like Save**), 44 px tap targets, icon buttons with names, form fields that link their errors, alerts with "Try again", loading and empty states, real tabs, and a themed confirm dialog that replaces the browser's `confirm`.
- Higher-contrast input borders, a darker red hover (readable white text), yellow "warning" and green "success" colours, and one focus ring colour everywhere.
- Save result, Help and photo crop dialogs now trap focus and return it. The success tick is no longer red.
- Toasts pause while hovered or focused, errors stay until dismissed, the close button is 44 px, and an Undo never outlives the real send ("Too late to undo" if pressed after).
- Later fixes in this layer: admin toasts moved below the admin header so they don't cover the save and selection bars, a header-height token replaced a magic number, and an error toast with an action no longer vanishes after 3.5 s (`f98e031`). Tabs no longer crash with an empty tab list (`4fe7ca8`).

### B1: result entry (U-01, U-02, U-03, U-05 to U-08, U-10 to U-12, U-39, U-50 to U-52)
- **Admins:** entry opens on the first unrecorded week; the week pills show which weeks are recorded, with counts and dates. "Replace them?" appears only when a recorded week's seating changed (WE-01, WC-01).
- Unsaved seating is kept on the device and offered back after a reload ("Restore unsaved Week N from …?") (WE-02, AE-02).
- Layout fits the admin column; a sticky "Next: Court 3 · 1st place team" line on phones; every seat is announced to screen readers (AE-01, WE-03).
- Roster sorted by name; search clears after seating; Enter seats a single match. "Swap 1st/2nd" per court. Typed points. Remove has an 8 s Undo. Select All and Reset ask first (WE-04, WE-06, WE-07, AE-12).
- Before writing, the week is re-read: if someone saved it elsewhere, the admin is asked (WC-04).
- An optional "Played on" date per week (WC-05, RP-14 entry side).

### B2: event day: setup, courts, RSVP list, pair teams (U-13 to U-21, U-54 to U-59)
- **Courts:** Unpublish asks; Publish with short courts lists the problems first and waits for the server. Generate now is offered on an empty board. Share links (public board, TV view, copy link) in the header. Phone layout of seats and the selection bar fixed. Red now means errors only (AS-04, WS-03, WS-04, AS-02).
- Previous/next run and a list of nearby Wednesdays on the courts page; "Tonight's run" after the 10 PM rollover (AS-19, WS-10).
- **Setup:** the form isn't shown when the saved settings failed to load (so nothing is overwritten). Saving a different Wednesday over a run that is still ahead asks first. With nothing saved, the form starts from the real default and Save stays off until an edit (AS-01, WS-01, WS-02).
- Date fields say "Wed, Dec 23 · 8:00 PM Toronto"; moving a night's start shifts its other times (AS-09, WS-12).
- **Event page:** an "On this page" jump bar, a folded long RSVP list with search, clearer waitlist and removal wording, an "Admin override" line after the cutoff, searchable pair-team pickers (AE-13, WS-13, WS-05).
- Guest name clash (CA010) explains what to do (DECISIONS #5) (WP-01).

### B3: players, claims, dashboard, admin shell (U-22 to U-26 copy, U-32 admin, U-60 to U-64)
- **Admins:** a one-row admin header with section nav; page titles; focus moves to the page heading on navigation (AP-06, A11Y-06).
- Dashboard "At a glance": next run, counts, cutoff, board state, last recorded week; pair-night aware (WC-06, AP-04).
- Archive and Delete dialogs stay open with the error on failure; Delete lists everything removed with the player; archive has an 8 s Undo (AP-01, WP-11).
- Add player checks names first and offers to restore an archived namesake (WP-02).
- Claims: reject and unlink ask in place; toasts for each action; the queue refreshes on focus and every 3 minutes (WP-03, WP-04).
- Player rows: quick Rename/Archive on wider screens, a 44 px ⋯ menu, "Show archived" as its own section, an "Account" marker (AP-08, WP-06).
- Standings and results CSV downloads on the dashboard (WC-18). "Set role" is now "Set badge" (WP-12).

### B4: public home and leaderboard (U-32/U-47 home, U-33 to U-38, U-65, U-66)
- **Players:** the name is a real button with rank and points; rows fit 375 px with "5 wks" under the name; "T2" reads "tied 2nd" (LB-01, LB-02, LB-05).
- Compact header on phones ("After week 5 of 8"), a legend under the table, "You" and "My row" for a claimed player (LB-04, LB-08).
- The home tab is in the URL (`/?tab=results&week=3`, `/?tab=pairs`), with page titles and a skip link (A11Y-06, A11Y-07, A11Y-14).
- Smaller logo and favicons (479 KB to 76 KB), a cache rule for `/logo/*`, and the holiday banner and pairs tab shown on first paint (PF-01, PF-02, PF-04).
- Stats dialog: weekly points, an accessible sparkline (LB-03). An admin-only page opened while signed out explains why you landed home (AP-07 part).

### B5a: results, pairs, court board, rules, errors (U-40, U-41, U-67 to U-70)
- **Results:** no empty photo box for visitors; "Won · 3rd overall"; "Court 1 (top)"; Remove photo asks (RP-01, RP-02, RP-04, RP-13).
- **Court board:** old boards say "This was the Wed, Nov 25 run"; "This is me" for people without an account; a warning when the connection drops (CB-01, CB-02, CB-04).
- `/courts` always opens tonight's board; a TV opened there follows to the next run. A not-found page for unknown links (CB-03, CB-10).
- TV mode: bigger names, 3 columns, a QR code, smooth scroll, and auto-reload after a crash (CB-06, CB-09, PF-14).
- **Fixed Pairing tab:** steps always shown, capacity shown once, clearer empty states (RP-06 to RP-09, RP-18). Rules: 44 px chips and court-numbering copy (CB-11, CB-14).

### B5b: RSVP dock, auth, profile, claims (U-42, U-43, U-71 to U-73)
- **Players:** a two-line dock ("Wed, Dec 23 · 6 spots left" / "Closes in 3h 15m"); during the 5 s window the main button reads "Undo" (RS-01, RS-03).
- Waitlist confirm explains what happens; success toasts say where you are (RS-02, RS-06).
- Guest names are checked before Confirm, with "Yes, I'm X" for a player's name (RS-07).
- Screen readers hear your own status only, not every count change (RS-16, A11Y-16).
- **Sign-in:** one email across tabs and methods, "Resend link" with a 60 s countdown, clearer errors (AU-01, AU-02, AU-03).
- **Profile:** a "Leaderboard" row with your claim status; big phone photos are shrunk before upload (AU-12, AU-11).

### Integration pass
- "Sign in to claim this player" reopens that player's sheet after signing in. Admin wording for RSVP errors on Fixed Pairing Nights. Scroll padding so focus isn't hidden under the dock or admin header. One `h1` per home tab. The Results week follows the URL. "Record results" heading and "Edit week N" links from the Results tab to `/admin/results?week=N`.

### Review fixes (RV-E, RV-S, RV-P)
- **Result entry (RV-E-01, High):** a recorded week's stored "Played on" date is no longer overwritten by a guessed date (cold `?week=` links, early taps, a failed check). The date is written only when the admin edits it, or for a week with nothing stored.
- **Drafts (RV-E-02/03):** a save hides the old restore offer; editing while it is open discards the old draft and protects the new seating; the leave dialog says whether a copy was really kept.
- Generate now is off for past runs (RV-E-04). Remove's Undo can't seat someone in another week (RV-E-05). Smaller RSVP-list and pair-team fixes (RV-E-06 to RV-E-10).
- **Admin shell (RV-S-01/02):** Rename/Archive quick buttons now really hide on phones; button style overrides now take effect (pill shapes, pressed "Show archived", phone padding).
- Claims keep the list when a refresh fails, with a warning (RV-S-03). Archive/Delete return focus to the Players heading (RV-S-05). Archive and court-editor Undo toasts stay while hovered or focused (RV-S-07). At most 3 error toasts (RV-S-08). CSV file dates use Toronto time (RV-S-09).
- **Public (RV-P-01):** whole-row tap on the leaderboard no longer relies on a positioned table row (an iOS Safari risk). **RV-P-02:** "claim X" is forgotten on sign-out, after 30 minutes, and when the sign-in dialog is closed without signing in (kept after an email link is sent).
- Guest names with emoji are counted like the server counts them (RV-P-03). Smaller dock, URL, TV-follow, banner and ARIA fixes (RV-P-04 to RV-P-09). CLAUDE.md updated (RV-P-10).

## Deferred and not done

**[API] items (need schema, RPC or data-contract changes; DECISIONS #8):**
- U-04 Seasons: needs a seasons table and a close-season RPC. The 8 weeks are filling up, so this is the most pressing.
- U-28 Score audit trail, rename/role logs, RSVP `added_by`: needs audit tables and triggers.
- U-26 Admin promotion: needs `admin_set_admin` / `admin_list_admins` RPCs (only the "Set badge" copy changed).
- U-27 Merge duplicate players: needs an `admin_merge_players` RPC.
- Cancel a night, several nights at once (WS-09, U-17 real fix): needs `event_settings` folded into `event_nights`.
- Change a pair partner in place (WS-14): needs an admin RPC.
- Pause the RSVP send while Undo is focused (A11Y-01, RS-03): changes the 5 s rule (DECISIONS #4).
- Prefill entry from tonight's RSVPs (WE-05): `RsvpApi.getRoster` needs a date argument.
- Password reset, sign-up confirmation resend, withdraw a claim (AU-03, AU-02 part, AU-15): auth and claim RPC changes.
- RSVP history, resolved-claims list (WC-19, WC-20): new read RPCs. Undo for an admin RSVP removal (WS-07): needs an RPC to keep the queue place.

**Skipped in the batches:**
- B1: Clear Week / undo a save (WE-14), undo for swap and Reset (WE-15), live "saved elsewhere" banner (WE-17), custom-points marker (WE-07 rest), near-duplicate name warning (WE-18), notes field (WC-05 rest), sign in again in place (WE-23): not asked for or need data work.
- B1/integration: an unsaved-changes guard on the admin header links: needs a data router. Demo "Played on": no demo storage for weeks. `/admin/results` has no break confirm: kept on purpose (DECISIONS #6).
- B2: "Link to player" for guest clashes (DECISIONS #5), inline "Add new player" in the team form, focusing the first invalid field (AS-12), a page-leave guard on Setup (AS-15), a link from the override line (WS-17 rest), a courts badge on the dashboard (WS-11), a server clock without pair nights (WS-21): scope or data changes.
- B3: bulk add and archive, filter chips (WP-15 to WP-17), RSVP and team lines in the archive dialog (WP-22), returning to the admin page after sign-in (AP-07 rest), "last Wednesday wasn't recorded" (weeks aren't tied to dates): scope or auth flow.
- B4: results cache (PF-03), avatar transforms (PF-07), lazy dialogs (PF-09), WebP logo, "Updated <date>": low value now, or needs tooling.
- B5a: native share sheet (CB-16), per-section Rules links (CB-18), screen Wake Lock (CB-21), a results skeleton (RP-19): polish.
- B5b: a claim-status cache per user (AU-17), the stats dialog's claim copy and nav placeholder (AU-16, AU-22), splitting the three files a little over 150 lines.
- Review: the claim intent still survives the sign-in dialog after an email link was sent, for up to 30 minutes (on purpose, so a same-tab link works). The RV-E-09 restore offer warns about saved results but can't say which is newer (`weeks` has no updated time: [API]).

**Owner questions still open (DECISIONS.md applied the conservative default):**
1. Run time (6-10, 8-10 or 7-9 PM): times unchanged; the quick-fill button states its 7-9 PM and a hint names the 8-10 PM default. A TODO in `content/rules.ts` records the disagreement.
2. Entry default week: first unrecorded week; replace confirm only when a recorded week changed.
3. Deleting players with history: Delete stays, with a full warning.
4. Undo toasts: server timing unchanged; the pressed button turns into Undo.
5. Guest name clash: `admin_convert_guest_rsvp` stays unwired; a clear message instead.
6. Record Week: still opens `/admin/results`.
7. Screenshots: none (see below).
8. [API] items: all deferred. 9. Scope: all batches done.
- Also waiting on organizers: the group chat name or link for the Fixed Pairing steps (`content/pairRegistration.ts`), and the two Rules TODOs (a new guest's starting court, the venue address).

## Behaviour changes to know about

**Admins**
- Result entry opens on the **first unrecorded week**, not Week 1. `/admin/results?week=N` (the Results tab's "Edit week N") opens that week.
- Unsaved seating is **kept on this device** (localStorage, per week) until saved or discarded. Editing the board while "Restore …?" is showing discards the old copy.
- Saving a recorded week whose seating changed asks "Replace them?". A week saved elsewhere since you opened it asks before overwriting.
- "Played on" is saved with the results: new weeks default to the latest Wednesday; a recorded week's date changes only if you edit it.
- Remove on the entry board has an Undo; Select All (over 8 players) and Reset ask first.
- **Admin toasts are now at the top**, under the header. Error toasts stay until dismissed (at most 3).
- Unpublish asks; Publish waits for the server and lists short courts first. Generate now appears on an empty board for a coming run.
- Setup won't show the form if the saved settings failed to load. Saving another Wednesday over a run still ahead asks first.
- The RSVP list folds when more than 12 are in; it has a search.
- Archive and Delete keep the dialog open on failure; archive has an 8 s Undo. Delete lists what is removed.
- **"Set role" is now "Set badge"** (cosmetic only; admin access is managed in Supabase).
- The dashboard has **CSV downloads** (standings, results) and an "At a glance" status block.
- Non-admins who open an admin link land home with "That page is for admins."

**Players and visitors**
- **The URL holds the home tab** (`/?tab=results&week=3`, `/?tab=pairs`); Back works between tabs you jumped to.
- **`/courts` redirects to tonight's board**; a TV opened that way follows to the next run. `/events/<date>` goes to that run's courts.
- **A not-found page** for unknown links (auth returns still land on `/`).
- **"This is me" on the court board is stored on the device** only, never sent to the server, and a claimed player always wins.
- During the 5 s after Cancel, the dock's main button reads "Undo". Toasts pause while hovered.
- Guest names are checked before Confirm. The dock no longer announces every count change.
- "Sign in to claim this player" reopens that player after signing in, for 30 minutes, in the same tab.
- No dashed photo box for visitors on Results; podium first on phones.
- Big profile photos are shrunk on the device before upload.

## Manual QA checklist

Highest risk first. Use staging for anything that writes.

**Phone (375 px)**
- [ ] Result entry, recorded week: change a seat, Save: "Replace them?" appears; Cancel writes nothing; Save writes and the Results page shows the same date as before.
- [ ] Result entry, `?week=1` cold load (the Results tab's "Edit week 1"): the date field shows Week 1's stored date, not today's Wednesday. Save one change: the date is unchanged on Results.
- [ ] Draft: seat a player, reload: "Restore unsaved Week N from …?". Restore brings it back; Discard drops it. Reload again, ignore the offer and seat someone: the offer goes and that seating is what comes back after another reload. Save: no offer remains.
- [ ] Two tabs on one week: save in one, then the other: "Week N changed since you opened it"; "Don't save" offers "Reload Week N".
- [ ] Courts: Unpublish asks first; Publish with a short court lists warnings, then shows "Publishing…" and "Published". A past run with no board: Generate now is off ("This run is over").
- [ ] Setup: network off at load shows only the error and Try again. With nothing saved, Save is off until an edit. A saved run ahead plus another Wednesday: the replace confirm names the date.
- [ ] RSVP: Going, Cancel: the dock button reads "Undo" and has focus; Undo restores you and the toast goes. Cancel and wait 5 s: "I'm in" again. Cancel, switch apps, come back, tap Undo (dock or toast): "Too late to undo", and no join confirm opens.
- [ ] Sign in: email kept across tabs and methods; "Resend link" counts down; an expired link opens in link mode. Close the dialog after tapping "Sign in to claim X": opening Sign in again no longer mentions X.
- [ ] Entry layout: four taps move the "Next: …" line; Remove then Undo returns the player; Swap 1st/2nd keeps points with places; typed points stick; the save bar is one row.
- [ ] Players: Rename/Archive quick buttons hidden, ⋯ menu has everything; names readable. Archive offline: the dialog keeps the error. Archive online: Undo toast stays while touched/hovered.
- [ ] Courts seats in two columns; the selection bar is one row (Sit out / Not coming / Cancel).
- [ ] Leaderboard: long names truncate, "5 wks" under the name, tapping anywhere on a row opens that player (also on an iPhone with iOS 15-17), and tapping the search box opens nothing.
- [ ] Dock: "Wed, Dec 23 · 6 spots left" / "Closes in …" never cut; waitlist confirm copy; a guest name "J" errors under the field.
- [ ] Results: no empty photo box for visitors; podium, courts, then photo; "Court 1 (top)".
- [ ] Court board: "This is me" pins you after a reload; "Not you? Clear" works; airplane mode shows the warning within a minute.
- [ ] Rules chips are 44 px and wrap. Fixed Pairing: steps show while teams load; "Full" is gold.

**Laptop (1280 px)**
- [ ] Entry: one readable column; full "Save Week N & Compute Leaderboard" label; "Admin dashboard" with changes asks "Leave Week N without saving?" and says the device kept a copy.
- [ ] Admin header one row with section nav; page titles "<Page> · Admin · Wendy Wednesdays"; toasts sit under the header, not over the save bar.
- [ ] Dashboard "At a glance" lines match each page; CSV files open in a spreadsheet (ties as T2, names with commas in one cell, today's Toronto date in the file name).
- [ ] Claims: Reject asks in place; Approve toasts and moves focus; with the network off, a refresh shows "Couldn't refresh claims" above the still-visible list.
- [ ] Add player: an archived namesake offers Restore; two archived namesakes say so with points and weeks.
- [ ] Event page: jump bar; RSVP list folds above 12 in and doesn't fold while you are searching; on Dec 23 no Add player/guest, and a failed removal shows a message.
- [ ] Pair night form: moving Starts moves the other times; switching to Individual folds them.
- [ ] Leaderboard: Wks column, legend, "My row" for a claimed player; `/?tab=results&week=3` opens Week 3; `week=7` before week 7 is played moves the URL to the shown week.
- [ ] `/admin/players` signed out: home shows "That page is for admins."; refresh clears it.

**TV (1920 x 1080, `/courts?tv=1`)**
- [ ] Lands on the current run with `?tv=1`; 3 columns; names readable from about 8 m; QR opens `/courts`.
- [ ] Smooth scroll with the header fixed; reduced motion turns pages.
- [ ] After the rollover (or a clock edit on staging) it moves to the next run; with the TV clock a day fast, it comes back to the right run once the server time is known (needs a recent Fixed Pairing Night, which carries the server clock).
- [ ] A crash screen reloads itself after 30 s (at most 3 times in 5 minutes).

**Screen reader (VoiceOver or NVDA)**
- [ ] Entry: each seat is announced ("Ana: Court 2, 1st place"); slots read "Ana, Court 2, 1st place team, 10 points".
- [ ] Leaderboard: Tab stops once per player ("Name, tied 2nd, 30 points. Open stats"); cells read "tied 2nd"; rows are not announced as buttons.
- [ ] Home: one level-1 heading per tab; tabs announce their state; Skip to content works.
- [ ] Dock: nothing on page load or a count change; "You're going." after confirming.
- [ ] Toasts: a "Too late to undo" toast keeps focus on its Dismiss button. After archiving, focus lands on the "Players" heading.
- [ ] Admin navigation announces the new page's heading.

## Screenshots

There are no before/after screenshots (DECISIONS #7: no new dependency and no driving the owner's browser). To make them later, see `after/README.md`: check out `0cb7203` for "before" and this branch for "after", run `npm run dev` in demo mode, and capture the listed pages at 375, 1280 and 1920 px with the browser's own screenshot tool.
