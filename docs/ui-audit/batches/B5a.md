# B5a: results, pairs, court board, rules, errors

Batch B5a of the UI audit plan (`../SUMMARY.md`), built on B0 (`B0-primitives.md`) and bound by `DECISIONS.md`. No change to pair-night rules, RSVP timing, schema, RPCs or data contracts, and no new dependencies.

## Resolved

| ID | What changed |
|---|---|
| U-40 / RP-01 | Visitors see nothing when a week has no podium photo. Admins keep a placeholder ("Only admins see this") with Add photo. |
| U-40 / RP-02 | Court cards say "Won · 3rd overall" / "Lost · 4th overall" above each team. The chip is decorative. |
| U-40 / RP-04, WE-21 | Remove photo asks first (`useConfirm`, danger), is a danger button, and the spinner shows on the pressed button only. |
| U-40 / RP-05 | Phones: podium, courts, then the photo. From `sm` up, the podium and the photo sit side by side with the courts below. |
| U-41 / CB-01 | A board older than the current session gets a top banner, "This was the Wed, Nov 25 run.", with a link to `/courts` labelled "Tonight's courts" (or "This week's courts" when the run isn't today). The heading is "Courts · Wed, Nov 25". A past run that was never published says "No courts were posted for this run." The clock is `usePairNights().now`, which is server-corrected whenever pair nights exist. |
| U-41 / CB-02 | "This is me": when nobody is claimed, a search lists "This is me: Gus" buttons. The pick goes to localStorage (`wendy_board_me`, `{ id, name }`) and drives the existing banner and ring. The banner offers "Not you? Clear". A pick who isn't on that board gets "Gus isn't on this board. Not you? Clear". A claimed player always wins over a pick. |
| U-67 / RP-13 | Results show "Court 1 (top)" and a one-line note: courts count from the top, not the gym's numbers. |
| U-67 / CB-07 | Seeds read "Seed 3" on the phone board. TV mode drops them. |
| U-67 / CB-11 | Rules: "the top court" / "the bottom court" throughout, the points example is by position, and a new paragraph explains the two numbering systems. |
| U-68 / CB-03 | `/courts` redirects to the current run's board (`getSessionDate`) and keeps the query (`?tv=1`). A TV opened that way carries `state.follow` and moves to the next run once the session rolls over. `/events/:id` redirects to `/events/:id/courts`. |
| U-68 / CB-04 | When a refresh fails with a board on screen, a warning sits under the heading: "Can't reach the server. Showing the courts from 7:42 PM; reconnecting…". The footer line stays. |
| U-68 / CB-05 | Public errors map `NETWORK` to "Check your connection and try again." Every other code becomes "The courts aren't available right now. Try again in a moment." (`publicBoardErrorMessage`). |
| U-68 / CB-06, CB-08, CB-21 (part) | TV: names `text-5xl`, `minmax(34rem)` columns (3 at 1920 px), no seeds, a QR code to `/courts` with "Scan for your court", a sticky black header inside the scroller, and a 20 px live dot. |
| U-68 / CB-09 | On `?tv=1` the crash screen reloads itself after 30 s, at most 3 times in 5 minutes (sessionStorage counter), and says so on screen. |
| U-68 / CB-10 | `/` renders the app and `*` renders a public "Page not found" page with links to the leaderboard, `/courts` and `/rules`. I checked the auth paths: magic links, OTP and OAuth all redirect to `window.location.origin`, so they land on `/` (`SupabaseAuthProvider.tsx`), and `authUrl.ts` only strips params. No auth return reaches the not-found page. |
| U-68 / CB-13 | No-board copy depends on the case. A Fixed Pairing Night says "no starting courts" and links "See the teams". A future run shows the built-in cutoff time. A past run has its own copy. The current run keeps the old copy. |
| U-68 / CB-19 | "No run on that date" has the nav, plain copy ("Courts are posted for Wednesday runs only…"), "See this week's courts" and "Back to the leaderboard". |
| U-68 / CB-23 (boundary) | The crash screen has the page layout (`text-3xl` heading), Reload, and a plain `<a href="/">` "Go to the leaderboard", because it sits outside the router. |
| U-69 / RP-06 | The registration steps render whatever the roster state (loading, failed or loaded). |
| U-69 / RP-07 | On the tab, the notes and the format are behind a "More details" `<details>`. The dialog still shows everything. |
| U-69 / RP-08 | Empty list: "No teams yet. Teams are added by the organizers from the group chat." After closing: "No teams were added for this night." I used "organizers" to match the rest of the app's copy. |
| U-69 / RP-09 | `pairRegistrationSteps(nightLabel)`. On the tab, step 1 reads "…votes in the poll for Wed, Dec 30…". The dialog and banner say "that night's poll". The old step 1 ("Choose a partner.") is merged into it. |
| U-69 / RP-18 | Capacity shows once, in the header: "Teams registered 4 / 12" plus "8 team spots left", or "Full: every team spot is taken" in gold, with a gold bar. The red badge and the list's duplicate line are gone. |
| U-70 / CB-12 | Times unchanged (DECISIONS #1). There is a TODO above `PLAY_TIME` in `content/rules.ts` describing the 6-10 / 8-10 / 7-9 PM disagreement. |
| B0 follow-up | The withdraw toast passes `onClick: res.data.undo`, so "Too late to undo" works. |
| RP-10 (part) | The Fixed Pairing tab has an `h2` "Fixed Pairing Nights" plus an intro, like Results. The night card is `h3`, and the podium and court headings are `h4`. |
| RP-11 | The week pills and night pills use B0 `useTabs` (roving tabIndex, arrows, Home and End, tabpanel). The admin team list still uses `PairNightToggle`, which falls back to `aria-pressed` buttons in a labelled group when no `tabs` is passed. |
| RP-12, RP-20 | Results and Fixed Pairing errors use `Alert` with a 44 px "Try again". A failed background refresh of the teams is a warning `Alert` with retry. |
| RP-16 | Shared points show once per team (per player only if they differ). The podium shows points too. |
| RP-17 (part) | The podium badge has an sr-only "1st place". The footer legend is in `App.tsx` (follow-up). |
| RP-19 (part) | The instructions stay mounted across night switches, so only the team list collapses. There is no skeleton. |
| RP-21 | Results dates use `formatSessionDate` ("Wed, Dec 17"), "today" is Toronto's, the meta line is lower case with `·`, and the loading text is "Loading results…". |
| RP-22 | The week row fades at both edges on phones (`mask-image`). |
| RP-24 | "Pick your partner to register." hint, with the blocked and error text linked to the button by `aria-describedby`. |
| CB-14 | Rules chips are 44 px. They wrap on phones, where the chip bar isn't sticky (so it doesn't cover the screen), and stay sticky from `sm` up. `scroll-mt` matches. |
| CB-15 | Timeline: "After the cutoff: the organizer posts the starting courts… from Courts in the Who's playing bar, or at /courts". "Can't make it after the cutoff?" replaces "Wednesday afternoon". |
| CB-16 (part) | Share tools: Copy link and Copy as text first, then "For the gym" (QR, TV mode in a new tab, Print). |
| CB-17 | `CopyLinkButton` keeps a constant `aria-label`. The live region announces the result. |
| CB-18 (part) | The Rules page button reads "Copy link". |
| CB-20 | "On court with A, B and C · 1 open seat". "You're sitting out" / "You start sitting out. Stay close…". "Sitting out" is the only term (board, TV, text copy). |
| CB-22 | Courts are two columns from `md` up. Alternates are 4 columns. |
| CB-24 | The Suspense fallback is centred with a spinner (`LoadingState`). A chunk-load failure shows "A new version is available" plus Reload. |
| PF-06 | Week photo: `loading="eager"`, `decoding="async"`, `fetchPriority="high"`, `width/height` 1080. |
| PF-14 | TV auto-scroll is driven by `requestAnimationFrame` at 30 px/s (fractional position), caps frame gaps at 100 ms, idles while `document.hidden`, and keeps the reduced-motion page turn (75 % of the screen, so the sticky header doesn't hide rows). |
| RP-03, RP-15, RP-23 | Already done by B0 (`PhotoCropModal` on `useDialogBehavior` + `useBackdropClose`, "See the teams" on `modalBtnPrimary`). |

## Deferred

| ID | Why |
|---|---|
| RP-14 | `weeks.played_on` is never written. Needs a logic change (Weekly Entry) **[API]**. |
| RP-17 (legend) | The footer medal legend is in `App.tsx` (B4). |
| LB-17 (in U-67) | Leaderboard file (B4). |
| WE-20 | "Add podium photo" from the save-success dialog is in admin files (B1). |
| CB-16 (share sheet) | `navigator.share` left out to keep the change small. Copy link covers it. |
| CB-18 (per-section links) | A copy-link button per Rules section: M effort for little gain. |
| CB-21 (Wake Lock) | `navigator.wakeLock` is optional polish. The screen's own sleep settings matter more. |
| RP-19 (skeleton) | The spinner box stays. The jump is smaller now that the instructions stay mounted. |
| DECISIONS #4 (button turns into Undo) | Only applies to the self-registration card, which is off in the app. The toast Undo is enough. |
| AdminNotFound part of CB-23 | Admin file (B3). |

## Follow-ups (other batches' files)

- `App.tsx` (B4): the medal legend should use the `gold/silver/bronze` tokens and show only on Results (RP-17).
- `AdminPairTeams.tsx`: it now gets `aria-pressed` night pills automatically. If it ever gets a tabpanel, pass `tabs` from `useTabs`.
- `public/_redirects` / Cloudflare: `/index.html` is redirected to `/` by Pages itself. If that ever changes, add a route.
- `src/pages/admin/AdminLayout.test.tsx` failed once under full-suite load ("/admin/event is titled…", 946 ms) and passed on rerun and alone. It looks like a timing flake, not related to this batch.
- Organizers: name or link the group chat in `content/pairRegistration.ts` once they supply it (RP-09). Confirm the run time (U-70).

## New files

`components/PublicTopNav.tsx` (shared nav for the board, rules, not-found and invalid-date pages), `pages/NotFoundPage.tsx`, `hooks/useBoardMe.ts`, `courtboard/BoardHeader.tsx`, `BoardEmptyState.tsx`, `ThisIsMe.tsx`, `pairs/SelfRegistrationPanel.tsx` (the on-site form and card moved out of `FixedPairingView`; `UNDO_MS` is re-exported), `results/resultLabels.ts`. Tests: `results/Results.test.tsx`, `pages/CourtBoardPage.test.tsx`, plus additions to `PublicCourtBoard.test.tsx`, `FixedPairing.test.tsx`, `ErrorBoundary.test.tsx` and `publicCourtView.test.ts`.

## Manual QA

**Phone (375 px)**
- [ ] Results as a visitor, on a week with no photo: no dashed box. The podium comes first, then the courts, then the photo if there is one. Court 1 reads "Court 1 (top)" and each team reads "Won · Nth overall".
- [ ] Results as an admin: Remove photo opens a confirm. Cancel keeps the photo. Remove shows a spinner on Remove only.
- [ ] Week pills: the edges fade, and arrow keys move between weeks with a keyboard.
- [ ] Fixed Pairing: the steps show while the teams load. "More details" opens the notes. Each night's steps name that night's poll. Capacity shows once, and "Full" is gold.
- [ ] Court board for this week: search your name, then "This is me". The banner and ring show. Reload: still pinned. "Not you? Clear" removes it.
- [ ] Turn on airplane mode with a board open: the warning appears under the heading within a minute.
- [ ] Rules: the chips are 44 px and wrap. Tapping one scrolls to the section without the heading hidden.

**TV (1920 x 1080, `/courts?tv=1`)**
- [ ] The redirect lands on the current run with `?tv=1`. Names are readable at about 8 m. There are 3 columns.
- [ ] The QR code opens `/courts` on a phone.
- [ ] The header stays put while the page scrolls smoothly (no 1 px stepping). With reduced motion it turns pages.
- [ ] After the run rolls over (or by editing the clock on staging), the TV moves to the next date by itself.

**Old board link**
- [ ] `/events/<last Wednesday>/courts`: the banner reads "This was the … run" and "This week's courts" opens `/courts`. An unpublished old date reads "No courts were posted for this run."
- [ ] `/events/2026-12-24/courts`: the nav, the plain copy and "See this week's courts".
- [ ] `/event/2026-12-23/courts` (typo) shows "Page not found". `/events/2026-12-23` goes to its courts.
- [ ] A magic link and a Google sign-in still land on `/` and sign in.
