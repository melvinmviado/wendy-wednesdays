# UI audit: summary and proposed plan

Written 2026-12-17 from the code at `a66f7c4` (main). Nothing in the app was changed.

## How this was done

- 15 read-only auditors ran in parallel: 8 page groups, 3 cross-cutting areas (accessibility, design system, performance) and 4 admin-workflow traces. Each wrote one file in this folder (list at the end).
- **Code review only, no screenshots.** The repo has no Playwright, Cypress or Storybook, and adding one is a new dependency. Layout at 375 / 768 / 1280 px was worked out from the Tailwind classes, so items marked "check at 375px" need a look on a real phone.
- I re-checked the three Critical UI findings against the code myself (`useWeeklyEntry.ts:38` starts at week 1; `handleSaveWeek` has no "week already recorded" check; there is no `beforeunload` or draft; `AdminLayout.tsx:54` caps `<main>` at `max-w-2xl` while `EntryBoard.tsx:18` and `CourtsPanel.tsx:73` switch on viewport `lg:` / `xl:`).

**Raw totals:** 346 findings: 5 Critical, 57 High, about 150 Medium, about 135 Low. After de-duplication: **73 consolidated items** (U-01 to U-73) below, plus grouped Low items.

Some of the generic brief does not apply: there are no match scores, ELO, win %, streaks, divisions, tournaments or user approvals beyond player-name claims. Where the workflow needs one of those, it is listed as a gap.

## Executive summary

The public side is in reasonable shape: good loading, error and empty handling, sensible Supabase fallbacks, and body-text contrast passes everywhere. **The serious problems are in the admin workflows, above all weekly result entry**, which admins use every Wednesday from a phone:

1. A saved week can be **overwritten without warning**. Entry always opens on Week 1, and nothing shows which weeks are already recorded. Three auditors found this on their own.
2. A half-entered night is **lost** on reload, a back-swipe, the phone dropping the tab, or the screen's own "Leaderboard" button.
3. On a laptop (1024px and up) the entry screen is **squeezed into a 248px column**, and on a phone the roster sits thousands of pixels below the courts it fills.

Next come missing confirmations and undo on actions that are hard to take back: Unpublish blanks the gym TV in one tap, rejecting a claim blocks the player for 7 days, and removing a week photo is one tap. The weekly cycle also forces page hops: settings and Generate are on Setup, review and publish are on Courts, and there are no links between them or to the public board.

Underneath most of the visual and accessibility findings are **missing shared primitives**. There are about 91 button recipes, "danger" looks the same as "primary", 11+ native `window.confirm` prompts, three dialogs that skip the focus handling `ModalShell` already has, and a toast system whose Undo can't be reached by keyboard in 5 s. Fixing those once fixes dozens of findings.

A few gaps need **schema or RPC work** and are outside a UI pass: seasons, a score audit trail, admin promotion in the UI, and merging players. They are listed separately so you can schedule them.

## Top 10 issues

| # | Item | Why it matters |
|---|---|---|
| 1 | **U-01** Saved week overwritten silently | Permanent data loss; one forgotten tap |
| 2 | **U-02** Unsaved entry lost on reload or navigation | A whole night's seating gone on a phone |
| 3 | **U-03** Entry layout broken at 1024px and up | Entry unusable on a laptop |
| 4 | **U-05** Phone entry: roster far from courts, no feedback on where a tap landed | The day-of flow; errors in finishing order |
| 5 | **U-13** Unpublish in one tap; Publish ignores warnings | Gym TV and phones go blank mid-event |
| 6 | **U-14 / U-15** Generate, review, publish and share are spread over 3 pages with no links | 3+ page hops every week |
| 7 | **U-29** Undo toasts: 5 s, can't be paused, out of keyboard reach | WCAG 2.2.1 (A) on the main RSVP cancel |
| 8 | **U-25** Dashboard says almost nothing about tonight (and the badge is wrong on pair nights) | "Is everything ready?" takes 7-8 taps over 4-5 pages |
| 9 | **U-16 / U-17** Setup can overwrite settings the admin never saw, or quietly reset this week's run | Wrong time or capacity; players pushed to the waitlist |
| 10 | **U-30** No Button / ConfirmDialog / Field primitives | Root cause of about 40 findings |

## Consolidated findings

Sorted by severity, then admin impact (**A** = admin core task, **a** = admin secondary, **P** = public), then effort. "Batch" refers to the plan below. **[API]** = needs a schema, RPC or data-contract change, deferred unless you approve it.

### Critical

| ID | Finding | Impact | Effort | Source IDs | Batch |
|---|---|---|---|---|---|
| U-01 | Weekly entry always opens Week 1. Pills don't show recorded weeks, and Save never asks "Week N already has results for X players. Replace them?" No undo. | A | M | WE-01, WC-01, AE-03 | B1 |
| U-02 | Unsaved seating discarded on reload, back-swipe, tab discard, the "Leaderboard" button or layout links. `isDirty` is never shown; no draft, no `beforeunload`. | A | M | WE-02, AE-02, WE-10 | B1 |
| U-03 | Entry screen uses viewport breakpoints inside a 624px admin `<main>`: courts column about 248px at 1024px and up, two slots at about 104px each at 1280px and up. | A | M | AE-01 | B1 |
| U-04 | No seasons: closing a season means deleting rows in the SQL editor every 8 weeks. **[API]** | A | L | WC-02 | Deferred |

### High

| ID | Finding | Impact | Effort | Source IDs | Batch |
|---|---|---|---|---|---|
| U-05 | Phone entry: courts above, roster below in a nested `60vh` scroll. No "next slot" indicator, no announcement of where a player landed. | A | M | WE-03, AE-04, A11Y-13 | B1 |
| U-06 | Entry roster sorted by points, search not cleared after a seat, no clear button, Enter does nothing. | A | S | WE-04 | B1 |
| U-07 | Fixing a reversed winner takes 4 precise taps; no "Swap 1st/2nd". | A | S | WE-06 | B1 |
| U-08 | Save bar and admin toasts offset for an RSVP dock admin pages don't have; together they cover about 200px of a 667px screen. | A | S | AE-05, WE-22 | B1 |
| U-10 | Quick-add result shown at the top of the screen, far from the field on a phone. | A | S | AE-10, WE-18 | B1 |
| U-11 | Last write wins: a second admin's (or tab's) save is overwritten silently. Fix: re-load the week before saving and compare (existing `loadWeekPlacements`). | A | S | WC-04, WE-17 | B1 |
| U-12 | Week numbers have no date: `weeks.played_on` is never written, though `saveWeekMeta` exists. | A | M | WC-05, WE-19, RP-14 | B1 |
| U-39 | Weekly `SlotCell` is `div role=button` with a nested `<button>`; label drops points. | A | S | A11Y-03, AE-11 | B1 |
| U-13 | Unpublish acts on one tap (no confirm, no undo); Publish goes out with warnings showing. | A | S | AS-04, WS-06 | B2 |
| U-14 | "Generate now" is on Setup, the board on Courts, with no link either way; the empty board only says "use Event setup". | A | S | AS-03, WS-03, AS-05 | B2 |
| U-15 | No admin link to the public board, TV view or copy-link. | A | S | WS-04, AS-24 | B2 |
| U-16 | If settings fail to load, Setup still shows an empty form and "Nothing yet, default applies", and saving overwrites the unseen row. | A | S | AS-01 | B2 |
| U-17 | Saving a later Wednesday while this week's custom run is ahead silently resets this week to defaults (UI confirm now; real fix **[API]**). | A | S | WS-01 | B2 |
| U-18 | With no row the form is blank; the only quick-fill sets 7-9 PM while the default says 8-10 PM. Needs your answer on the run time. | A | S | WS-02, AS-18 | B2 |
| U-19 | Court editor is one column at 375px (2 columns start at 380px), and the selection bar wraps to about 170px. | A | S | AS-02, AS-07 | B2 |
| U-20 | Pair teams typed in by hand: two native full-roster selects per team, about 84 taps for 12 teams, no search. | A | M | WS-05 | B2 |
| U-21 | Guest with a roster player's name stops generation (CA010) with a raw error. The existing, unused `admin_convert_guest_rsvp` RPC would fix it from a "Link to player" action. | A | M | WP-01 | B2 (needs OK) |
| U-22 | Archive and Delete dialogs close even when the action fails; the error toast auto-dismisses in 7 s. | A | S | AP-01 | B3 |
| U-23 | Claim Reject is one tap next to Approve (and locks the requester out for 7 days); focus is lost after Unlink, Approve and Reject. | A | S | WP-03, AP-19, AP-02 | B3 |
| U-24 | Add player ignores an archived namesake and skips `validatePlayerName`, creating duplicates (and there's no merge). | A | S | WP-02, AP-11, WP-05 | B3 |
| U-25 | Dashboard shows only "N/cap in" and pending claims: no date, waitlist, cutoff, board state, last recorded week, or pair night. The badge shows individual RSVPs on a pair night. | A | M | WC-06, AP-04, AP-05, WC-07, WS-11 | B3 |
| U-26 | Promote and demote admins is SQL-only; "Set role" sets a cosmetic badge. **[API]** for the RPC; copy fix in B3. | A | M | WP-24, WP-12 | Deferred + B3 |
| U-27 | No merge for duplicate players. **[API]** | A | L | WP-23 | Deferred |
| U-28 | Score changes leave no trace (no `updated_by`, no log). **[API]** | A | M | WC-03 | Deferred |
| U-09 | SaveResultModal, HelpModal and PhotoCropModal skip `useDialogBehavior`: no focus in, trap or return. SaveResultModal has no name, raw zinc/red colours and a **red success tick**. | A+P | S | A11Y-04, AE-07, DS-03, DS-04, RP-03, AU-10, WE-11 | B0 |
| U-29 | Undo toasts (5 s, 8 s in the court editor) can't be paused, don't pause on hover or focus, and sit far from focus in the DOM. Fails 2.2.1 (A). | A+P | M | A11Y-01, RS-03, RS-04 | B0 (+question 4) |
| U-30 | About 91 button recipes in 4 shared and 14 local systems; `modalBtnDanger` = brand primary; shared bases are 40px. | A+P | M | DS-01, DS-02, DS-09, DS-13, AP-10, AE-15, AE-19, AS-16, AU-25, RP-23 | B0 |
| U-31 | Focus drops to `<body>` after menus open dialogs, inline confirms swap, toasts act, buttons unmount. | A+P | M | A11Y-05, AU-09, AU-14, RS-05, AS-21, AU-05 | B0 + each batch |
| U-32 | Every admin route and home tab has the same `document.title`; no focus move on navigation. 2.4.2 (A). | A+P | S | A11Y-06, AP-23 | B0 hook, B3/B4 apply |
| U-33 | Leaderboard rows are `<tr tabIndex=0>` with an `aria-label` that hides points; focus ring clipped. 4.1.2 (A). | P | M | A11Y-02, LB-02 | B4 |
| U-34 | At 375px the name gets about 50px, and `truncate` in an auto table may push Points off-screen (check at 375px). | P | M | LB-01, LB-13 | B4 |
| U-35 | On a phone no standings row is visible without scrolling (hero, intro, banner, dock); the banner also shifts the painted table. | P | M | LB-04, LB-09, PF-02 | B4 |
| U-36 | Weeks played (the first tie-breaker) is never shown, so tied order looks random. | P | S | LB-05, A11Y-18 | B4 |
| U-37 | Sparkline points are focusable but nameless; per-week points shown nowhere else. | P | S | LB-03 | B4 |
| U-38 | `logo.png` is 479 KB at 640px, shown at 28-112px, and is also the favicon. | P | S | PF-01, PF-08 | B4 |
| U-40 | Results: "No podium photo yet" box for every visitor; court chips show overall rank, read as court rank; photo Remove is one tap. | P+a | S | RP-01, RP-02, RP-04, WE-21, RP-05 | B5a |
| U-41 | Court board: past runs look current (old links, last week's QR); "Your court" only works with a claimed account. | P | S-M | CB-01, CB-02 | B5a |
| U-42 | RSVP dock truncates the countdown at 375px; the waitlist confirm reads like a confirmed spot; count wording varies. | P | M | RS-01, RS-02, RS-08, RS-09 | B5b |
| U-43 | Sign-in forms don't share the email; "Check your email" has no resend and loses focus. | P | S | AU-01, AU-02 | B5b |

### Medium (grouped)

| ID | Finding | Impact | Effort | Source IDs | Batch |
|---|---|---|---|---|---|
| U-50 | Entry labels wrong: "Leaderboard" and "View Standings" go to the dashboard; stepper says "5 points" but steps by 1. | A | S | AE-06, AE-08, WE-08, WE-09, WC-08, WC-12 | B1 |
| U-51 | Entry: X removes with no undo; "Select All" seats the whole roster with no confirm; Reset copy doesn't name the week. | A | S | AE-12, AE-14, WE-15, WE-16, WC-13 | B1 |
| U-52 | Points change one tap at a time (defaults reach 24 with 12 courts). | A | S | WE-07 | B1 |
| U-53 | Leaderboard "Record Week" opens the legacy page, which skips the break confirm. | A | S | WE-12, WC-09 | B1 (question 6) |
| U-54 | Event page: entry is buried below pair teams and the full RSVP list; no "edit this week" path. | A | M | AE-13, WE-13, WC-10, WC-11 | B2 |
| U-55 | Another run only via a hand-typed `?date=`; the page rolls over at 10 PM and tonight's board disappears; device clock, not server. | A | S | AS-19, WS-10, WC-14, WS-21 | B2 |
| U-56 | `datetime-local` shows no weekday or zone; other dates don't follow a moved start; clearing "opens" unreliable; individual nights show unused fields; one open form unmounts another. | A | S | AS-09, AS-10, WS-12, AS-14, AS-15 | B2 |
| U-57 | Lowering capacity silently waitlists people; RSVP removal has no undo; no search in a 24+ row list; "RSVP closed" while admin tools still work. | A | S | WS-13, WS-07, WS-15, WS-20, WS-17 | B2 |
| U-58 | On a pair night the event page still offers individual Add player/guest; shared `busy` spinner; silent refresh failures. | A | S | WS-08, WS-14 (UI part), AE-16, AE-17 | B2 |
| U-59 | Court editor: "Remove from court" vs "Take off the board" sound alike; red used for everything; Publish flips before the server answers; no generated/published time. | A | S | AS-06, AS-08, AS-20, WS-18 | B2 |
| U-60 | Admin sections reachable only via the dashboard; non-admins silently redirected; tall header on a phone. | a | M | AP-06, AP-07, AP-22 | B3 |
| U-61 | Claims: badge doesn't jump to Claims; no success message; stale busy state; never refreshes; "No requests" when the feature is unavailable; competing requests. | A | S | AP-03, WP-04, WP-08, WP-09, WP-10, AP-12, WP-21, AP-13, WP-20 | B3 |
| U-62 | Player list: actions only behind a 36px kebab; archived mixed in; counts ignore filters; no account-linked indicator; archived search gives no hint; no busy state. | A | S | AP-08, AP-09, AP-14, AP-15, AP-16, WP-06, WP-07, WP-17, WP-19 | B3 |
| U-63 | Delete warning omits cascades (RSVPs, seats, claims); no archive undo; namesake restore error generic; backdrop closes typed dialogs. | A | S | WP-11, WP-13, WP-14, WP-22, AP-17, AP-18, AP-21 | B3 |
| U-64 | No export or print. A client-side CSV of standings and results needs no API (data is already loaded). | a | M | WC-18 | B3 (optional) |
| U-44 | 11+ native `window.confirm` prompts next to themed confirms; no ConfirmDialog primitive. | A+P | M | DS-08, AE-09, WE-23, LB-24 | B0, then each batch |
| U-45 | Input borders 1.8-2.0:1 (1.4.11 needs 3:1); brand hover 3.27:1; no semantic warning/success tokens; focus ring colour varies. | A+P | S | A11Y-08, A11Y-09, AS-17, DS-10, DS-11, DS-12 | B0 |
| U-46 | Small targets: toast dismiss about 20px, kebab 36px, rules chips 32px, "Try again" links about 20px, Clear about 24px. | A+P | S | A11Y-11, A11Y-20, AP-08, WP-18, RS-12, CB-14, RP-12, LB-18, DS-06 | B0 + each batch |
| U-47 | Tab pattern incomplete everywhere (home, auth, pair night toggle): no tabpanel, `aria-controls` or arrow keys. | P | M | A11Y-07, LB-06, AU-07, RP-11 | B0 Tabs, apply B4/B5 |
| U-48 | The same error banner pasted 11 times; raw Supabase messages shown to the public. | A+P | M | DS-07, LB-12, CB-05 | B0 Alert |
| U-49 | Spinner, loading and empty-state drift (42 files import `Loader2`). | A+P | S | DS-15, DS-18, LB-22, RP-19, CB-24 | B0 |
| U-73 | Live-region noise: nested toast regions, dock announces every poll, stats panel read in full. | P | S | A11Y-15, A11Y-16, A11Y-17, RS-16, RS-22, LB-23 | B0 / B5b |
| U-65 | Home: tab not in the URL; "Supabase Connected" shown to the public; medal legend in raw colours far below; season state never stated; no "my row". | P | M | LB-07, LB-08, LB-10, LB-16, WC-17, LB-14, DS-20 | B4 |
| U-66 | Results tab refetches on every visit (height jump); tab bar shifts when Fixed Pairing appears; above-the-fold photo is `loading=lazy`. | P | S | PF-03, PF-04, PF-06 | B4 |
| U-67 | Results count courts 1..N while the board uses facility numbers; bare "#3" seeds read as courts. | P | S | RP-13, LB-17, CB-11, CB-07 | B5a (copy) |
| U-68 | Court board: stale warning at the bottom; TV names too small and no QR; dated URLs go stale (add `/courts` to tonight); unknown URLs render home; crash screen can loop. | P | S | CB-03, CB-04, CB-06, CB-08, CB-09, CB-10, CB-13, CB-19, CB-23 | B5a |
| U-69 | Fixed Pairing tab: instructions hidden while loading, long on a phone, empty state contradicts the group-chat flow, "this week's poll" for two nights. | P | S | RP-06, RP-07, RP-08, RP-09, RP-18 | B5a |
| U-70 | Rules says 6-10 PM; fallback is 8-10; quick-fill 7-9. | P+A | S | CB-12, AS-18 | B5a (question 1) |
| U-71 | RSVP: no success feedback; guest names checked only after Confirm; sheet too tall; pair bar lacks keyboard handling; retry shows nothing. | P | S-M | RS-06, RS-07, RS-10, RS-13, RS-15 | B5b |
| U-72 | Auth: field errors never clear; stale return error; profile doesn't show linked player or claim status; claim flow lost after sign-in; 5 MB limit rejects phone photos. | P | M | AU-04, AU-06, AU-12, AU-13, AU-11 | B5b |

### Low (grouped by batch)

- **B0:** DS-05, DS-14, DS-16, DS-17, DS-19, DS-21, DS-22, DS-23 (Podium dead code), DS-24, DS-25, A11Y-14 (skip link, footer inside main), A11Y-19, A11Y-20, AE-21 (`animate-spin`).
- **B1:** AE-18, AE-20, WE-18, WE-22.
- **B2:** AS-22, AS-23, WS-15, WS-16, WS-18, WS-19, WC-21.
- **B3:** AP-14 to AP-23, WP-13 to WP-19, WP-21, WP-22, WC-22.
- **B4:** LB-18 to LB-24, PF-05, PF-07, PF-09 to PF-13, PF-15, PF-16.
- **B5a:** CB-14 to CB-24, RP-15 to RP-24, PF-14.
- **B5b:** RS-11, RS-14, RS-17 to RS-24, AU-16 to AU-24.

### Deferred: needs a schema, RPC or data-contract change (your call)

| Item | What it needs |
|---|---|
| U-04 Seasons (WC-02) | `seasons` table, `season_id` on scores and weeks, close-season RPC, season picker. Until then: a runbook in `docs/` |
| U-28 Score audit trail (WC-03); renames and role changes (WC-16); RSVP `added_by` (WC-15) | Append-only audit tables plus triggers, roster RPC change |
| U-26 Admin promotion (WP-24) | `admin_set_admin`, `admin_list_admins` RPCs |
| U-27 Merge players (WP-23) | `admin_merge_players` RPC with conflict rules |
| Cancel a night (WS-09); several nights configured at once (WS-01 real fix) | The "fold `event_settings` into `event_nights`" item |
| Change a pair partner in place (WS-14) | Admin RPC |
| Pause the server commit while an Undo toast is focused (A11Y-01, RS-03) | Changes the 5 s rule in `useRsvp` / `usePairRegistration` |
| Prefill entry from tonight's RSVPs (WE-05) | `RsvpApi.getRoster` gains a date argument (no new RPC); seeding from `court_assignments` needs a mapping |
| Password reset, sign-up resend, withdraw a claim (AU-03, AU-02 part, AU-15) | Auth flow and claim RPC changes |
| RSVP history, resolved claims list (WC-19, WC-20) | New read RPCs |

## Shared-component root causes (fix once, benefit many)

| Primitive (B0) | Replaces | Fixes |
|---|---|---|
| `Button` + `IconButton` (variants primary, secondary, quiet, **danger distinct from primary**; sizes with md = 44px) | `appStyles` btn*, `modalBtn*`, `authStyles`, `weekly/styles`, 14 local constants | U-30, U-46, parts of U-08, U-59 |
| `Dialog` (ModalShell plus `returnFocusRef`, labelled title, no backdrop-close while dirty) and `ConfirmDialog` (async, keeps open on error) | 3 hand-rolled modals, 11+ `window.confirm`, inline confirm swaps | U-09, U-22, U-31, U-44, U-13, U-51, RP-04 |
| `Toasts` v2: pause on hover/focus, errors stay until dismissed, action toasts at least 10-20 s visible (server timing unchanged), 44px dismiss, `placement` prop for admin (no dock offset), single live region | `admin/Toasts` + `useToasts` | U-29 (UI part), U-22, U-08, U-73 |
| `Field` / `Input` / `Select` with label, hint, error, `aria-invalid` / `aria-describedby`, 3:1 border token | 22 text controls, 7 field constants | U-45, AU-04, AS-12, AS-22 |
| `Alert` (error, warning, info with retry) and `LoadingState` / `EmptyState` | 11 pasted error banners, about 20 spinner lines | U-48, U-49, U-16 |
| `Tabs` (roving tabindex, arrow keys, tabpanel) | home tabs, auth tabs, night toggle | U-47 |
| `useDocumentTitle` + focus-on-route-change | none | U-32 |
| Token fixes: `--color-line-strong` for inputs, accessible brand hover, `warn` / `success` semantic tokens, legend on `gold` / `silver` / `bronze` | raw palette uses | U-45, DS-10, DS-20 |

## Proposed optimization plan

Branch `ui-audit-optimizations` off `main` (pushing `main` deploys production, so nothing goes there). One commit per batch, or per logical step inside a batch. `npm test` and `npx tsc -p tsconfig.app.json --noEmit` must pass before each commit.

| Batch | Scope | Owns (files) | Depends on | Parallel with |
|---|---|---|---|---|
| **B0 Foundations** | Primitives and token fixes above; migrate `ModalShell`, `Toasts` and the 3 rogue dialogs; keep old exports as thin wrappers so other batches can migrate call sites gradually. Delete `Podium.tsx`. | `tokens.css`, `base.css`, `appStyles.ts`, new `components/ui/*`, `admin/ModalShell.tsx`, `admin/Toasts.tsx`, `hooks/useToasts.ts`, `hooks/useDialogBehavior.ts`, `SaveResultModal.tsx`, `weekly/HelpModal.tsx`, `results/PhotoCropModal.tsx` | none | none (done first) |
| **B1 Result entry** (admin, first) | U-01, U-02, U-03 (container queries, no `AdminLayout` change), U-05 to U-08, U-10 to U-12, U-39, U-50 to U-53 | `WeeklyEntryScreen.tsx`, `weekly/*`, `hooks/useWeeklyEntry.ts`, `hooks/useCourtBoard.ts`, `utils/weeklyEntry.ts` (display helpers only, scoring untouched), `AdminResultsPage.tsx` | B0 | B2, B3 |
| **B2 Event day: setup, courts, RSVP list, pair teams** (admin) | U-13 to U-21, U-54 to U-59 | `AdminEventPage.tsx`, `AdminSetupPage.tsx`, `AdminCourtsPage.tsx`, `courts/*`, `admin/EventSettingsPanel`, `DateTimeField`, `SavedSettingsSummary`, `PairNight*`, `CourtAssignmentsSettings`, `CourtRangeForm`, `GenerateBoardSection`, `AdminPairTeams`, `AdminAddPairTeamForm`, `rsvp/Admin*`, related hooks, `lib/courtSettings.ts` (error map) | B0 | B1, B3 |
| **B3 Players, claims, dashboard, admin shell** (admin) | U-22 to U-25, U-26 (copy only), U-60 to U-64, apply U-32 to admin | `AdminLayout.tsx`, `AdminDashboard.tsx`, `adminTasks.ts`, `useAdminBadges.ts`, `AdminPlayersPage.tsx`, `admin/AddPlayerForm`, `PlayerList`, `PlayerActionsMenu`, `PlayerAdminDialogs`, `*PlayerDialog`, `RenamePlayerModal`, `SetRoleModal`, `claims/ClaimRequestsPanel`, related hooks | B0 | B1, B2 |
| **B4 Public home and leaderboard** | U-33 to U-38, U-65, U-66, apply U-32 and U-47 to home | `App.tsx`, `AppNav.tsx`, `hooks/useHomeTabs.ts`, `leaderboard/*`, `LeaderboardTable.tsx`, `PlayerStats*`, `stats/*`, `WebsiteLogo.tsx`, `public/logo/*`, `index.html`, `public/_headers` (cache rule) | B0 | B5a, B5b |
| **B5a Results, pairs, court board, rules, errors** | U-40, U-41, U-67 to U-70 | `results/*` (minus PhotoCropModal), `pairs/*`, `courtboard/*`, `CourtBoardPage.tsx`, `RulesPage.tsx`, `rules/*`, `content/*`, `ErrorBoundary.tsx`, `AppRoutes.tsx` (a `/courts` route and a public 404) | B0 | B4, B5b |
| **B5b RSVP dock, auth, profile, claims (user side)** | U-42, U-43, U-71 to U-73 | `rsvp/*` (minus `Admin*`), `auth/*`, `claims/ClaimSection.tsx`, related hooks | B0 | B4, B5a |
| **V Verification** | Fresh reviewer agent on the whole diff; tests for changed admin flows (week default and replace confirm, draft restore, swap, unpublish confirm, archive dialog error, add-player namesake); `CHANGELOG.md` | none | all | none |

**Waves:** B0 alone, then wave 1 = B1, B2 and B3 in parallel (admin first), then wave 2 = B4, B5a and B5b in parallel. The file ownership above doesn't overlap. Where a batch needs a one-line change in another batch's file, it leaves a note instead of editing, and I make the change after the wave. Each parallel agent works in its own git worktree, and I merge the worktrees in order.

**Unchanged throughout:** scoring and ranking (`getDefaultTeamPoints`, `ranking.ts`), RSVP rules and timings, schema, RPC signatures and the `{ ok, data }` contract. No new dependencies. Items that would cross that line are in the deferred table, plus U-21, which calls an existing RPC that nothing calls today (question 5).

## Questions for you (they change admin behaviour)

1. **Run time:** is the run 6-10 PM (Rules), 8-10 PM (fallback) or 7-9 PM (quick-fill)? I'll make the quick-fill and the Rules copy agree with your answer (U-18, U-70).
2. **Entry default week:** open on the first week with no results, or on the last recorded week + 1? And should a replace confirm appear on every save of a recorded week, or only when the seating changed?
3. **Deleting players with recorded weeks:** keep Delete (with a better cascade warning), or hide it when the player has history and leave only Archive?
4. **Undo toasts:** the UI-only fix keeps the 5 s server send but makes Undo reachable: the pressed button becomes "Undo", and the toast pauses on hover or focus. Is it OK that a paused toast could outlive the send? Or do you want the send itself delayed while paused? That would change the 5 s rule.
5. **Guest name clash (U-21):** OK to wire the existing `admin_convert_guest_rsvp` RPC to a "Link to player" action on guest RSVP rows? It is already deployed but has no caller.
6. **Record Week button:** point the leaderboard's "Record Week" at `/admin/event` (with the break confirm), or keep the legacy `/admin/results` page?
7. **Screenshots:** the before/after comparison in `docs/ui-audit/after/` needs a browser. Options: (a) add `@playwright/test` as a dev dependency (needs your OK); (b) I drive Chrome through the Claude in Chrome extension against `npm run dev`; (c) skip screenshots and rely on tests plus your manual QA.
8. **Deferred items:** do you want any of the [API] items (seasons, score audit trail, admin promotion, merge) planned as a separate feature after this pass? Seasons is the most pressing, as the current 8 weeks are filling up.
9. **Scope cuts:** any batch to drop or postpone? B5a and B5b are mostly polish; B0 to B3 carry the admin value.

## Files

`00-inventory.md`; `public-leaderboard.md` (LB), `public-results-pairs.md` (RP), `public-rsvp.md` (RS), `public-courtboard-rules-errors.md` (CB), `auth-profile-claims.md` (AU), `admin-dashboard-players.md` (AP), `admin-event-entry.md` (AE), `admin-setup-courts.md` (AS); `accessibility.md` (A11Y), `design-system.md` (DS), `performance.md` (PF); `workflow-players-roles.md` (WP), `workflow-sessions-events.md` (WS), `workflow-score-entry.md` (WE), `workflow-corrections-seasons-reporting.md` (WC).
