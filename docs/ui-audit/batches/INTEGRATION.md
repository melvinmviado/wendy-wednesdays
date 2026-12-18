# Integration pass: batch follow-ups

After B0-B5b were merged, each batch's "Follow-ups" list was checked against the merged code. Only UI-only, safe items were done. Nothing here changes the schema, RPCs, the `{ ok, data }` contract, RSVP timing, or dependencies (DECISIONS.md).

Checks: `npx tsc -p tsconfig.app.json --noEmit` clean, `npm test` 97 files / 1037 tests (was 95 / 1028), `npm run sync:functions -- --check` clean.

## Done

| From | Item | What changed |
|---|---|---|
| B5b | Claim after sign-in (AU-16) | Tapping the sheet's sign-in footer (now "Is this you? **Sign in to claim this player**") calls `rememberClaimIntent`. Once the visitor can claim, `hooks/useResumeClaim` reopens that player's sheet once, and `ClaimSection` opens the form and clears the intent. Closing the sheet clears it too, and an intent for a player no longer on the board is dropped. Test: `leaderboard/ClaimResume.test.tsx` |
| B5b / B2 (WS-08) | Admin wording for RSVP errors | `useRsvpAdmin` maps errors through `toAdminRsvpError`, so a Fixed Pairing Night refusal reads the admin message. Test in `useRsvpAdmin.test.tsx` |
| B5b / B2 (WS-17) | `AdminRsvpList` schedule wording | Passes `admin` to `RsvpScheduleInfo` ("Closed to players. You can still change the list…" instead of "RSVPs closed"). Test in `AdminRsvpList.test.tsx` |
| B5b (A11Y-10) + B1 #3 | Scroll padding under fixed bars | `base.css`: `html:has([data-rsvp-dock])` gets `scroll-padding-bottom` (dock + safe area), `html:has([data-admin-header])` gets `scroll-padding-top` (`--spacing-admin-header`). Markers are on `DockShell` and the `AdminLayout` header, so neither rule applies elsewhere. The Players page's claims heading dropped its `scroll-mt-24` (the padding now clears the header) |
| B4 (A11Y-14) | One `h1` per home tab | "Weekly Results" and "Fixed Pairing Nights" are `h1`, like the leaderboard's season title; their subheadings moved up a level (Week N, court cards, Podium, Teams, the night header, the register / registered cards). Inactive panels are `hidden`, so only one `h1` is exposed at a time. `HomeTabs` already focuses the first `h1, h2` |
| B4 | Results week without a remount | `WeeklyResultsScreen` follows a new `initialWeek` (adjust-state-in-render; `null` keeps the current week) and reports pill picks through `onWeekChange`. `useHomeTabs` drops `resultsKey` and adds `showWeek`, so `?week=` follows the pill bar (same history entry). Test: `results/WeeklyResultsScreen.test.tsx` |
| B1 #4 | `onBackToLeaderboard` prop | Renamed `onBack` in `WeeklyEntryScreen`, both admin pages and two tests. Behaviour unchanged |
| B2 (AE-13, WC-10) | "Record results" heading and `?week=` | The entry header reads "Record results" (subtitle "Court cards: 2 teams per court"). `WeeklyEntryScreen` reads `?week=N` (1-8, via the new shared `parseSeasonWeek`) and `useWeeklyEntry` opens it instead of the first unrecorded week (an explicit week wins over DECISIONS #2's default; out-of-range values are ignored). Admins get an "Edit week N" link on the Results tab to `adminResultsWeekHref(N)` = `/admin/results?week=N`: the results page holds only the entry, so nothing loads above it and it saves corrections without the break confirm (as B1 left it). Tests in `WeeklyEntryScreen.test.tsx` and `WeeklyResultsScreen.test.tsx` |
| B3 | `CLAIMS_SECTION_ID` | Moved from `adminTasks.ts` to `adminRoutes.ts` (dashboard and Players page import it from there) |
| B4 | `adminRoutes.ts` comment | Now says the results route serves Record Week and the Edit week link |
| B4 (PF-11) | Stable `nights` in `usePairNights` | A poll that returns the same nights keeps the old array |

## Already done by another batch

| From | Item | Where |
|---|---|---|
| B5b | `FixedPairingView` toast passes `onClick: undo` | The withdraw toast lives in `pairs/SelfRegistrationPanel.tsx` and passes `res.data.undo` directly; the RSVP dock (`useRsvpDockFlow`) passes `undo` too |
| B5a | Medal legend uses gold / silver / bronze tokens | `leaderboard/StandingsLegend.tsx` (B4) uses `bg-gold` / `bg-silver` / `bg-bronze`, right under the table whose rank badges carry the medals. Results label their own medals (`PodiumPairs` "1st place", court card chips) |
| B1 #1, B2 (AS-07) | Admin toasts over bottom bars | Admin toasts are at the top (`f98e031`) |
| B1 #3 | Admin header height token | `--spacing-admin-header` in `tokens.css`; no `4.75rem` left |
| B2 | `WhosPlayingSheet` passes `capacity` and `closedForPlayers` | Both are passed |
| B2 (WS-08), B5b | Admin `PAIR_NIGHT` wording / `RsvpScheduleInfo` `admin` prop | Added by B5b; wired above |
| B3 (AP-07 part) | Admin-denied note on the home page | `AdminDeniedNote` (B4) |
| B3 | Error toast actions expiring | `useToasts` leaves an error toast's action without `expiresAt` unless the caller sets one |
| B4 | `FixedPairing.test.tsx` merge | Merged; passes |

## Skipped

| From | Item | Reason |
|---|---|---|
| B1 #2 | Unsaved-changes guard on the layout's SPA links | Needs a data router (`useBlocker`) or a dirty flag in the admin context: a routing change. The entry draft already covers the loss |
| B1 #5 | Demo `saveWeekMeta` | Data-layer work (a new demo implementation), not UI |
| B1 #6 | `/admin/results` `breakNights` | Left alone on purpose (DECISIONS #6, B1 brief); corrections there save straight away |
| B2 (AE-13) | Card wrapper around the entry screen | A layout change beyond the heading; the header's bottom border and the jump bar already mark the section |
| B2 (WS-21) | Server clock offset without pair nights | Needs a new server-time read (an RPC or data-layer change) |
| B2 | Move `adminCourtsHref` into `adminRoutes.ts` | Optional; it already builds from `ADMIN_ROUTES` and sits with the board's other links |
| B2 (WS-11) | Courts status badge on the dashboard | New feature with its own data |
| B2 | `AdminLayout.test.tsx` "RSVP list" text | Informational; the test passes |
| B3 | Shared `tidyPlayerName` / `playerNameKey` in `utils/playerName.ts` | Changes name validation for Weekly Entry quick-add; name normalisation mirrors SQL (CLAUDE.md), so it needs its own change |
| B3 | `RoleBadge` "Role:" wording | Done after all: B4 changed it to "Badge:" (matches the "Set badge" rename). Noted in review RV-S-10 |
| B3 (AP-07 rest) | Return to `state.from` after sign-in | Auth flow change (magic links can land on another device) |
| B4 (PF-03) | Module cache for `useWeeklyResults` | Less needed now: the Results panel stays mounted and a week jump no longer remounts it |
| B4 | WebP logo | Needs an image editor export |
| B5a | `AdminPairTeams` tabpanel, `_redirects` note, organizers' group chat link / run time | Not actionable here (no tabpanel; Cloudflare already handles it; owner content) |
| B5a | `AdminLayout.test.tsx` flake | Not seen in this pass (two full runs green) |
| B5b | Split `AuthModal` (175), `ClaimSection` (164), `WhosPlayingSheet` (172) | Not touched in this pass; B5b judged the split not worth the churn |

## Notes

- A claim intent stays in sessionStorage if the visitor closes the sign-in dialog without signing in, so a later sign-in in the same tab still reopens that sheet (and the dialog's subtitle names the player). Clearing it on close would break the same-tab magic-link case. Left as B5b designed it.
- `:has()` is needed for the scroll padding (Safari 15.4+, Chrome 105+, Firefox 121+). Older browsers just keep the old behaviour.

## Manual QA

1. Signed out, open a player's sheet, tap "Sign in to claim this player", sign in with a password: the same player's sheet reopens with the claim form focused.
2. Home, keyboard: Tab through the leaderboard rows to the bottom; the focused row stays above the RSVP dock.
3. Admin event page: use the jump bar (RSVPs, Results); the target lands below the sticky header.
4. Results tab: pick Week 2 in the pills, the URL shows `week=2`; open a player's weekly log, tap Week 1: Results shows Week 1 without a reload flash. As an admin, "Edit week 1" opens `/admin/results?week=1` on Week 1.
5. Screen reader on each home tab: one level-1 heading per tab.
