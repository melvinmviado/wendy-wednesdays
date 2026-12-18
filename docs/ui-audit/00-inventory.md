# UI audit: 00 inventory

Written 2026-12-17 from the code at `a66f7c4` (main).

## Stack

| Concern | What the app uses |
|---|---|
| Framework | React 19 SPA, Vite 6, TypeScript strict (`noUnusedLocals`, `noUnusedParameters`) |
| Routing | react-router 7, `BrowserRouter`. Routes in `src/AppRoutes.tsx`. Admin pages, rules and the court board are lazy-loaded. Home tabs (`Leaderboard`, `Results`, `Fixed Pairing`) are component state, not URLs (`src/hooks/useHomeTabs.ts`) |
| Styling | Tailwind 4 configured in CSS. Tokens in `@theme` in `src/tokens.css` (dark theme only: `ground`, `surface`, `raised`, `line`, `ink`, `ink-soft`, `muted`, `brand*`, `ok`, `gold/silver/bronze`, `spacing-dock`, sheet and dialog animations). Shared class strings in `src/components/appStyles.ts`. No component library |
| Icons | lucide-react |
| State | No global store. Auth in context (`src/context/*`), everything else in hooks (`src/hooks/*`). Admin pages share `toasts` and `claimQueue` through the `AdminLayout` outlet context |
| Data | Supabase (untyped client). Each feature has a Supabase and a demo (localStorage) API. Results are `{ ok, data } | { ok: false, error }` |
| Auth / roles | Supabase Auth: magic link, password, optional Google. Roles: anonymous visitor, signed-in user (may claim one player), admin (`profiles.role = 'admin'` or JWT claim). `AdminLayout` is the only client guard; RLS and `is_admin()` enforce on the server. Demo mode: any 6-character password signs in as admin |

## Commands

| Command | Notes |
|---|---|
| `npm run dev` | http://localhost:5173. Without `.env` it runs in demo mode (localStorage data, any 6-char password = admin) |
| `npm test` | vitest + jsdom + testing-library, 72 test files. Forced into demo mode. Needs Node 22.22.2+ or 24.15+ |
| `npx tsc -p tsconfig.app.json --noEmit` | Type-check (no npm script) |
| `npm run build` | `tsc -b && vite build`; needs Supabase env or `ALLOW_DEMO_BUILD=1` |
| `npm run test:db` | SQL tests against staging/local only |
| Lint / format | **None** (no ESLint, no Prettier) |
| Storybook | **None** |
| E2E / browser automation | **None** (no Playwright or Cypress; adding one is a new dependency, so it needs approval). The audit is therefore done **from code, without screenshots** |

## Page inventory

### Public (anyone)

| Route | Entry | Main components | Shared pieces |
|---|---|---|---|
| `/` Leaderboard tab | `src/App.tsx` | `leaderboard/LeaderboardView`, `SeasonHeader`, `HolidayBreakBanner`, `LeaderboardToolbar`, `StandingsStatus`, `LeaderboardTable`, `RankBadge`, `RankMovement`, `PlayerStatsDialog` / `PlayerStatsModal`, `stats/*`, `claims/ClaimSection` | `AppNav`, `Avatar`, `Toasts`, `RsvpDock`, `appStyles` |
| `/` Results tab | `src/App.tsx` | `results/WeeklyResultsScreen`, `WeekPillBar`, `PodiumPairs`, `CourtResultCard`, `WeekPhoto`, `PhotoCropModal` (admin upload) | same |
| `/` Fixed Pairing tab (only while a pair night is coming) | `src/App.tsx` | `pairs/FixedPairingView`, `PairNightToggle`, `PairNightHeader`, `PairRegistrationInfo`, `PairRegistrationButton`, `PairTeamList` (`TeamRegisterForm`, `RegisteredTeamCard`, `PartnerSelect` behind `selfRegistration`, off in the app) | same |
| RSVP dock (fixed bottom of `/`) | `rsvp/RsvpDock` | `RsvpBar`, `RsvpConfirmPanel`, `RsvpIdentityPicker`, `RsvpScheduleInfo`, `WhosPlayingSheet`, `RsvpGroup`, `PairNightDockBar`; admin-only inline tools `RsvpAdminTools`, `AdminRowActions` | `ModalShell`, `Toasts` |
| `/events/:date/courts` (`?tv=1` for TV) | `pages/CourtBoardPage` | `courtboard/PublicCourtBoard`, `PublicCourtCard`, `TvCourtBoard`, `YourCourtBanner`, `ShareTools`, `UpdatedLine`, `QrCode`, `CopyLinkButton` | `WebsiteLogo` |
| `/rules` | `pages/RulesPage` | `rules/RulesSection` (copy in `content/rules.ts`) | `CopyLinkButton`, `WebsiteLogo` |
| Unknown public URL | `App` (catch-all `*` renders the home page, no 404) | | |
| Crash | `components/ErrorBoundary` (in `main.tsx`) | | |

### Signed-in user (on `/`)

| Feature | Components |
|---|---|
| Sign in / sign up | `auth/AuthModal`, `MagicLinkForm`, `PasswordForm`, `PasswordField`, `AuthField`, `GoogleButton`, `CheckEmail`, `DemoModeNotice` |
| Account menu, profile, photo | `auth/UserMenu`, `ProfileDialog`, `AvatarEditor` (react-easy-crop) |
| Claim a player | `claims/ClaimSection` (in the leaderboard) |

### Admin (`/admin/*`, guard `pages/admin/AdminLayout.tsx`)

| Route | Page | Main components |
|---|---|---|
| `/admin` | `AdminDashboard` | 4 cards from `adminTasks.ts`, live badges `useAdminBadges` (RSVP count, pending claims) |
| `/admin/event` | `AdminEventPage` | `admin/AdminPairTeams` + `AdminAddPairTeamForm` (pair nights), `rsvp/AdminRsvpList` (+ `AdminAddPlayerPicker`, `AdminAddGuestForm`, `AdminRenameGuestButton`, `AdminRemoveButton`, `AdminRowActions`), `admin/PairNightNotice`, `admin/RosterGate`, `WeeklyEntryScreen` (`weekly/EntryBoard`, `CourtsPanel`, `RosterPanel`, `SlotCell`, `TeamBlock`, `HelpModal`, `BreakSaveConfirm`), `SaveResultModal` |
| `/admin/players` | `AdminPlayersPage` | `admin/AddPlayerForm`, `PlayerList`, `PlayerActionsMenu`, `PlayerAdminDialogs` (`RenamePlayerModal`, `ArchivePlayerDialog`, `DeletePlayerDialog`, `SetRoleModal`), `RoleBadge`, `claims/ClaimRequestsPanel` |
| `/admin/courts` (`?date=`) | `AdminCourtsPage` | `courts/CourtBoardEditor`, `BoardHeader`, `CourtCard`, `BoardSeat`, `SeatPicker`, `SelectionBar`, `SittingOutTray`, `ActivityDrawer` (audit log) |
| `/admin/setup` | `AdminSetupPage` | `admin/EventSettingsPanel`, `DateTimeField`, `SavedSettingsSummary`, `PairNightsPanel`, `PairNightForm`, `CourtAssignmentsSettings`, `CourtRangeForm`, `GenerateBoardSection` |
| `/admin/results` (legacy, linked from the leaderboard's "Record Week") | `AdminResultsPage` | `WeeklyEntryScreen` only |
| `/admin/events` (legacy alias) | `AdminEventsPage` = `AdminSetupPage` | |
| `/admin/claims` (legacy) | `AdminClaimsPage` | `ClaimRequestsPanel` |
| `/admin/*` unknown | `AdminNotFound` | |

Admin chrome: `ModalShell` (dialogs), `Toasts` + `useToasts`, `appStyles` buttons, `DateTimeField`.

## Features the generic audit brief asks about that this app does not have

Player merge, bulk import, divisions, tournaments/brackets, ELO/rating, win %, streaks, data export, season start/close UI (the season is a hard-coded 8 weeks), match scores (results are court placements, not game scores), user approvals (only player-name claims). Auditors flag these as gaps only where the workflow clearly needs them.

## Known dead code

`components/Podium.tsx`, `public/vite.svg`, the `admin_convert_guest_rsvp` RPC.
