# Project: wendy-wednesdays

## Project overview
Site for Wendy Wednesdays, a weekly doubles pickleball night (Pickleplex Oshawa, per `src/content/rules.ts`).
- **Public:** season leaderboard, weekly results with a podium photo, the RSVP bar ("Who's playing"), the published starting courts (`/events/YYYY-MM-DD/courts`, `?tv=1` for a screen), the Rules page (`/rules`), and, while one is coming up, the "Fixed Pairing" tab (team-of-two nights, see the feature section).
- **Signed-in users:** set a display name and photo, and ask to claim their player on the leaderboard. (Fixed Pairing teams sign up in the group chat, not on the site: see the feature section.)
- **Admins** (`/admin`): enter results, manage players, roles and claims, the RSVP list, event times, the court board, Fixed Pairing Nights (Setup) and their teams (Event).
- **Format:** 4 players per court in two teams of two. Winners move up a court and losers move down. Points come from where your team places. A season is 8 weeks (hard-coded).

## Tech stack (ranges from package.json)
- react / react-dom ^19.0.0, react-router ^7.18.6 (`BrowserRouter`), typescript ^5.7.3
- vite ^6.2.0 + @vitejs/plugin-react ^4.3.4; tailwindcss ^4.0.9 + @tailwindcss/vite ^4.0.9
- lucide-react ^1.16.0, react-easy-crop ^6.2.5, @supabase/supabase-js ^2.119.0
- Tests: vitest ^5.1.1, jsdom ^31.0.1, @testing-library/react ^16.3.3 (+ dom, jest-dom, user-event)
- Edge Function runtime: Deno (`npm:@supabase/supabase-js@2`).
- Node (no `engines` pin): the build needs 18+ (Vite 6). `npm test` needs 22.22.2+ or 24.15+ (jsdom 31).

## Commands
| Command | What it does |
|---|---|
| `npm ci` | Install from `package-lock.json` |
| `npm run dev` | Vite dev server on http://localhost:5173 |
| `npm run build` | `tsc -b && vite build` into `dist/`. Fails without `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` unless `ALLOW_DEMO_BUILD=1` |
| `npm run preview` | Serves `dist/` |
| `npx tsc -p tsconfig.app.json --noEmit` | Type-check only (no npm script) |
| `npm test` | `vitest run src`. Forced into demo mode, so it never reaches Supabase |
| `npm run test:db` | SQL tests. Needs `psql` and `DATABASE_URL` for staging or local, never prod. `-- --migrate` applies every migration first |
| `npm run sync:functions` | Copies `src/lib/courtAssignment.ts` into `supabase/functions/_shared/`. `-- --check` only verifies |

There is no lint or format command: ESLint and Prettier are not set up.

## Project structure
- `src/main.tsx` sets up the ErrorBoundary, BrowserRouter and AuthProvider. `src/AppRoutes.tsx` lists every route; admin pages, rules and the court board are lazy-loaded.
- `src/App.tsx` is `/`: Leaderboard, Results and (while one is coming) Fixed Pairing tabs, held in the URL (`?tab=results&week=N`, `?tab=pairs`, through `hooks/useHomeTabs.ts`), plus the RSVP dock. Other public routes: `/courts` (redirects to the current run's board and follows it), `/events/:id` (to its courts) and a not-found page for unknown paths.
- `src/pages/`: `RulesPage`, `CourtBoardPage`, `admin/*`. `admin/AdminLayout.tsx` is the only admin guard. Navigate with `admin/adminRoutes.ts`, never string literals.
- `src/components/<feature>/`: admin, auth, claims, courtboard (public board), courts (admin editor), leaderboard, pairs (Fixed Pairing tab), results, rsvp, rules, stats, weekly (results entry).
- `src/data/`, `src/lib/`: Supabase access, with a demo version where one exists. `lib/` also has `supabase.ts`, `datetime.ts` (zone math), `courtAssignment.ts` (the seeding algorithm) and `qr.ts` (QR codes with no dependency).
- `src/hooks/`: state and data hooks. `src/utils/`: pure logic, with tests next to it. `src/content/rules.ts`: all Rules page copy.
- `src/index.css` (Tailwind entry), `src/tokens.css` (theme), `src/base.css`.
- `supabase/migrations/`: the schema, in filename order. `supabase/tests/`: SQL tests, each in a rolled-back transaction. `supabase/checks/`: read-only (`migration_status.sql`, `verify_admin_access.sql`).
- `supabase/functions/generate-court-assignments/`: Edge Function. `supabase/cron/court_assignments.sql`: the pg_cron job (not a migration).
- `docs/deploy-checklist.md` (migration order, Auth settings), `docs/court-assignments-runbook.md` (function and cron deploy).
- `public/`: `_headers` (CSP and caching), `_redirects`, `logo/`.

## Infrastructure
**Cloudflare Pages**
- Build command `npm run build`, output directory `dist`. There is no `wrangler.toml`, no Pages Functions and no CI in the repo.
- SPA routing: `public/_redirects` (`/* /index.html 200`).
- `public/_headers` holds a strict CSP. The build fills the Supabase origin into `dist/_headers` (`vite.config.ts`). Any new external origin (fonts, analytics, images) must be added there.
- Pushing `main` deploys production (the user's workflow). Preview-branch settings live in the Cloudflare dashboard, not the repo.
- Env vars are baked in at build time: set them for Production AND Preview, then redeploy.

**Supabase**
- Client: `src/lib/supabase.ts` (implicit auth flow, so magic links work on another device). With no credentials the app runs in **demo mode**: data in localStorage, and any 6-character password signs in as admin.
- Tables: `players`, `weekly_scores`, `weeks`, `profiles`, `player_claim_requests`, `rsvps`, `event_settings` (one row), `roles`, `player_roles`, `event_court_settings`, `event_assignment_meta`, `court_assignments`, `assignment_audit_log`, `event_nights` (per-night overrides), `pair_teams`, `pair_team_members`.
- Views: `season_leaderboard` (active players) and `court_assignment_board`.
- RLS reads:
  - Public: `players`, `weekly_scores`, `weeks`, `event_settings`, `event_nights`, roles, and published boards.
  - Users read only their own `profiles` and claim requests.
  - The audit log and drafts are admin-only.
- RLS writes need `public.is_admin()`, apart from a user's own profile and claim request.
- `rsvps` is sealed (RLS on, no policies): it is reachable only through SECURITY DEFINER RPCs (`set_rsvp`, `get_rsvp_state`, `get_rsvp_roster`, `admin_*_rsvp`). The court editor uses `court_assignment_*` RPCs.
- `pair_teams` / `pair_team_members` are sealed the same way: `get_pair_nights`, `get_pair_roster`, `register_pair_team`, `change_pair_partner`, `withdraw_pair_team`, and for admins `admin_register_pair_team` / `admin_withdraw_pair_team`. Admins write `event_nights` directly (RLS + `is_admin()`, no delete).
- Storage buckets, both public-read and both JPEG/PNG/WebP:
  - `avatars`: 2 MB, path `{uid}/avatar.*`.
  - `week-photos`: 5 MB, admin writes only.
- Realtime: migrations publish `court_assignments`, `event_assignment_meta` and (from `20261212`) `weekly_scores`, `players` and `player_roles`, which the leaderboard subscribes to.
- Migrations are applied **by hand** in the SQL Editor, in filename order. Each is idempotent and checks its prerequisites. Order and post-apply steps: `docs/deploy-checklist.md`.
- Types: **none are generated.** Row interfaces are written by hand in each data module, and the client is untyped.

**Env vars** (names only)
| Name | Set where | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env` locally; Cloudflare (Prod + Preview) | Supabase project URL; also feeds the CSP |
| `VITE_SUPABASE_ANON_KEY` | same | Public anon key. **Never** the service_role key |
| `VITE_GOOGLE_AUTH_ENABLED` | same, optional | `false` hides the Google button |
| `ALLOW_DEMO_BUILD` | build environment, optional | Lets a build run without Supabase (demo mode) |
| `CRON_SECRET` | `supabase secrets set` | Shared secret between the Edge Function and the cron job |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase sets these for the function | Edge Function access |
| Vault `court_assignments_project_url`, `court_assignments_cron_secret` | Supabase Vault | Read by the cron job |
| `DATABASE_URL` | your shell only | `npm run test:db` |

## Conventions
- TypeScript is `strict` with `noUnusedLocals` and `noUnusedParameters`. `tsc -b` in the build checks the test files too.
- Function components and hooks only, with named exports (only `App.tsx` uses a default export; `AppRoutes` wraps the named page exports in `lazy`).
- Use `@/` for `src/` in new code (most existing files still use relative imports).
- Keep components under ~150 lines. Put data logic in a hook and pure rules in `utils/` with a test.
- Handle loading, error and empty states for every data-driven view.
- Tailwind 4 is configured in CSS: tokens live in `@theme` in `src/tokens.css` (`bg-ground`, `bg-surface`, `text-ink`, `bg-brand`, `pb-dock`, …), loaded through `@tailwindcss/vite`. There is no `tailwind.config`. Use utilities and avoid custom CSS.
- Icons come from `lucide-react`. Decorative icons get `aria-hidden="true"`; spinners use `motion-safe:animate-spin`.
- Data access returns `{ ok: true, data } | { ok: false, error: { code, message } }` and does not throw to the UI. Postgres and Supabase codes are mapped to friendly messages (`utils/rsvpErrors.ts`, `toAdminError`, `toCourtError`).
- Features with a demo mode expose an API object with both implementations (`rsvpApi`, `courtAssignmentsApi`, `publicBoardApi`, `pairApi`).
- No global store: auth lives in context, and everything else in hooks.
- RSVP, team-registration and court-editor changes show at once and roll back if the server refuses. Cancelling an RSVP and withdrawing a team wait 5 s behind an Undo toast before reaching the server (sent at once if the page is hidden).
- Admin checks in the client are UI hints only. The real enforcement is RLS and `is_admin()`.

## Domain rules
- **Scoring:**
  - Admins enter each week's courts (numbered 1..N, 1 = top). Both partners share their team's points.
  - Default points: the loser of the bottom court gets 1 point, and each place above gets 1 more (`getDefaultTeamPoints` in `utils/weeklyEntry.ts`). Admins can edit points per court.
  - Rows go to `weekly_scores` (week 1-8, `court_number`, `finish_order` 1|2).
  - A trigger keeps `players.total_points` up to date (direct writes are blocked). The app reads `season_leaderboard`.
- **Ranking:** competition rank on points (1, 2, 2, 4). The display order breaks ties by weeks played, then name (`utils/ranking.ts`).
- **RSVP lock:**
  - The database enforces it. `set_rsvp` refuses after `rsvp_cutoff_at(session)` (RV001) and before `rsvp_open_at` (RV009). Admin RPCs bypass both.
  - The cutoff comes from the single `event_settings` row, which applies only to the session on its local date, from 7 days before the start until the end.
  - With no current row the built-in rule applies: run Wed 8-10 PM, cutoff **24 h before the start (Tue 8:00 PM)**, capacity 24 (`CUTOFF_HOURS_BEFORE_START`, from `20261211`). A saved row keeps its own cutoff; "Cutoff 24h before start" fills one in.
  - Once the live window ends, the session rolls over to the next Wednesday.
- **Time zones:**
  - Rules are evaluated in `America/Toronto`: Postgres `at time zone` on the server, `Intl` on the client (`lib/datetime.ts`, `utils/rsvpSchedule.ts`). They never depend on the viewer's zone, and daylight saving is handled.
  - The client clock is corrected to the server's `server_now`.
  - `event_settings.timezone` drives display and the admin form, but `set_rsvp`'s "today", the cron query and every fallback are Toronto-only.
  - Runs are Wednesdays only (DB CHECK).
- **Waitlist:** the queue is ordered by `created_at`. Places 1..capacity play; anyone after is waitlisted automatically. Cancelling and rejoining sends you to the back.
- **RSVP limits:** 3 per device token (stored only as a hash), 8 guests, 8 per network (hashed `cf-connecting-ip`).
- **Court assignment:**
  - Runs after the cutoff (CA011 before it), either from the cron job every 5 minutes or from "Generate now".
  - Confirmed guests become permanent players first (CA010 if one shares a player's name).
  - Seeding: season rank, then RSVP time, then id. Foursomes go onto the run's court list, top court first (e.g. `10, 9, 8, 7, 3, 2`); the rest sit out.
  - A new board is a draft unless auto-publish is on.
  - Boards edited by hand are only replaced by an admin forcing it (CA012). Every action is written to `assignment_audit_log`, which is append-only.
- **Fixed Pairing Nights** (`event_nights.format = 'fixed_pairs'`):
  - Players register as a team of two instead of RSVPing. Capacity counts teams. No waitlist.
  - A trigger refuses a new individual `'in'` RSVP on those dates (RV013); the RSVP bar shows a "register a team" bar instead. The cron job and "Generate now" skip them.
  - `counts_for_leaderboard = false` drives only the UI (holiday banner, admin "don't record a week" notice). Nothing writes `weekly_scores` automatically.
  - Players manage their team until `registration_cutoff_at`; admins add and remove teams at any time. Errors are PR001-PR011 (`utils/pairErrors.ts`).
  - A night with no `event_nights` row is a regular night. An `'individual'` row only marks points; its times and capacity are not used by the RSVP functions.
- **Permissions:**
  - Anyone can RSVP anonymously.
  - Signed-in users with a linked player RSVP only as that player.
  - Admin = `profiles.role = 'admin'` OR the JWT `app_metadata.role` claim. A demoted admin keeps access until their token refreshes (about 1 h).

## Gotchas and don't-do
- Don't commit secrets or `.env*` files, and don't edit `dist/`. If DB types are ever generated, don't hand-edit them.
- Don't edit `supabase/functions/_shared/`: change `src/lib/courtAssignment.ts` (keep it import-free), then run `npm run sync:functions`. `npm test` fails if the copy is stale.
- Don't edit a migration that may already be applied: add a new one.
- Never apply migrations, deploy the Edge Function or schedule cron yourself. The user reviews the SQL and runs it.
- Ask before destructive DB commands (drop, truncate, `supabase db reset`) and before adding dependencies.
- SQL and TS mirror each other by hand: schedule times and capacity (`rsvp_*` functions and `rsvpSchedule.ts`), name normalisation, rank rules. Change both together.
- Two court numbering systems: `weekly_scores.court_number` counts 1..N, while court assignments use facility numbers. They are not linked.
- `rsvps` is sealed, so the RSVP bar polls every 30 s instead of using Realtime. The public board polls every 60 s too, because Realtime doesn't tell anon visitors about an unpublish.
- The data layer has fallbacks for migrations that aren't applied yet (PGRST200/42P01/PGRST202 …). Don't mistake one for a real error path.
- Wall-clock-to-UTC conversion exists twice (`rsvpSchedule.ts` and `lib/datetime.ts`), with different handling of daylight-saving gaps.
- `profiles.avatar_url` must match `https://<ref>.supabase.co/storage/v1/object/public/avatars/<uid>/avatar.*` (DB CHECK).

## Known gaps / TODOs
- `src/content/rules.ts` has two TODOs: a new guest's starting court and the venue address.
- The run times disagree: Rules says 6-10 PM, the fallback is 8-10 PM, and the admin "next Wednesday" helper fills 7-9 PM.
- `rsvp_capacity()` keeps returning the settings row's capacity after that event ends; the migration's comment says it falls back to 24.
- Missing: CI, ESLint/Prettier, Edge Function tests, generated DB types, `.env.example`, sign-up CAPTCHA.
- The season is fixed at 8 weeks (SQL CHECKs and TS constants), and weeks are not linked to RSVP dates.
- Dead code: `public/vite.svg`, the `admin_convert_guest_rsvp` RPC (no caller).
- `README.md` is mostly starter text, and `docs/deploy-checklist.md` §5 uses old menu labels.
- Live project (user-confirmed 2026-12-17): every migration through `20261214` applied (including `20261211`, `20261212`, and Fixed Pairing Nights Phase 1 and Phase 2 `20261214000000_pair_nights_admin.sql`). The Edge Function and cron job are deployed, and the IP cap sees `cf-connecting-ip` (confirmed 2026-11-25). Re-check with `supabase/checks/migration_status.sql`.
- `event_settings` and `event_nights` overlap (an individual `event_nights` row ignores its own times and capacity). Folding them together is the "Later" item of the Fixed Pairing feature.

## Workflow
- Make small, focused changes; describe the plan before large refactors.
- Ask before making architectural decisions (new libraries, auth flow changes, schema redesigns).

## Feature: Fixed Pairing Nights (holiday break)

Status: **Phase 1 applied (user-confirmed 2026-12-17). Phase 2 implemented and its migration `20261214000000_pair_nights_admin.sql` applied (user-confirmed 2026-12-17).** Written 2026-12-17. The first night is Wed **2026-12-23**, so Phase 1 must be live by **Sat Dec 19**. That leaves time to register before the Dec 22 8 PM cutoff.

### 1. Goal and scope
- On Wed Dec 23 and Wed Dec 30 the season is paused. Players register as a **fixed team of two** instead of RSVPing on their own. These nights award **no season points**. Regular play resumes Wed Jan 6 2027.
- In scope:
  - a "Fixed Pairing" tab with a date toggle, a roster per night, and register, edit and withdraw;
  - a "Holiday break" banner on the leaderboard;
  - admin capacity settings (default 12 teams = 24 players).
- Out of scope: match format or bracket, a team court board, waitlists, and partner confirmation (see Open questions).
- Everything switches on from date-keyed rows in the database and off once the last night ends. No code change is needed on Jan 6.

### 2. Findings (current system)
- **There is no events table.**
  - The "event system" is the single-row `event_settings` (`id = 1`, `20261127000000_event_settings.sql`). It describes only the *current* run.
  - When no row matches, the built-in weekly rule applies (`rsvp_cutoff_at`, `rsvp_live_start/end`, `rsvp_session_date`, `rsvp_capacity`).
  - On the client, `src/lib/eventSettings.ts` reads and writes the row, `useEventSettings` holds it, and `EventSettingsPanel` on `AdminSetupPage` edits it.
  - One row can't describe two nights at once, which the date toggle needs. Per-date config already has a precedent: `event_court_settings` is keyed by `session_date date primary key`.
- **RSVPs** (`20261124000000_rsvps.sql`, with `set_rsvp` last replaced in `20261204000000_rsvp_abuse_limits.sql`):
  - Data model:
    - The sealed table is `rsvps(session_date, player_id | guest_name, status in/out, created_at = queue time)`, with `unique (session_date, player_id)`.
    - The queue (`rsvp_queue`) is derived: positions 1..capacity play, and the rest are waitlisted.
    - Race safety comes from `pg_advisory_xact_lock(hashtextextended('rsvp:' || d, 0))`.
  - RPCs: `get_rsvp_state`, `get_rsvp_roster`, `set_rsvp` and `admin_*_rsvp`. Errors use `RV0xx` SQLSTATEs, which `utils/rsvpErrors.ts` (`toRsvpError`) maps to codes and messages in `types/rsvp.ts`.
  - Client:
    - Interface: `RsvpApi` in `types/rsvp.ts`.
    - Implementations: `data/rsvps.ts` (`supabaseRsvpApi`) and `data/rsvpDemo.ts`, selected in `data/rsvpApi.ts`.
    - Hooks: `useRsvp` and `useRsvpSync`, polling every 30 s.
    - UI: `components/rsvp/RsvpDock.tsx`, mounted in `App.tsx`.
  - `set_rsvp` accepts any Wednesday up to `today + 7`. **Individual RSVPs for Dec 23 are already open** on the live site.
- **Court assignments:** cron's `court_assignment_due_sessions()` (`20261207000000`) generates a board for any date that has `'in'` RSVPs after the cutoff.
- **Leaderboard and points:**
  - Points are **not tied to dates**. An admin enters a week number (1-8) in `WeeklyEntryScreen` (on `AdminEventPage`). `saveWeekScores` in `data/weekEntry.ts` writes `weekly_scores`, and a trigger updates `players.total_points`. `season_leaderboard` is what the app reads.
  - No code awards points automatically, so a night "counts" only if an admin records it.
- **Navigation:** `App.tsx` defines a static `TABS` array (`'leaderboard' | 'weekly-results'`) and keeps the tab in state. `LeaderboardView` renders `SeasonHeader` and then the standings.
- **Identity:** `useMyPlayer()` returns the signed-in user's claimed player (`players.user_id`). In demo mode it is always null.

### 3. Data model changes
New migration `supabase/migrations/20261213000000_fixed_pair_nights.sql`. Write it to the repo's usual standard: idempotent, in one transaction, with precondition checks on `rsvps`, `court_assignment_due_sessions(timestamptz)` and `is_admin()`, and with design notes and a ROLLBACK block. Apply it after `20261211` and `20261212`.

**Why a team table plus a member table** (rather than one row holding `player1_id` and `player2_id`):
- "One team per player per night" becomes a plain `UNIQUE (session_date, player_id)`. That mirrors `rsvps_session_player_unique` and blocks races without a lock.
- With two columns, Postgres can't enforce uniqueness across both: uuids have no exclusion or GiST operator class for this.
- The same constraint also makes "partner = yourself" impossible.
- **Why not reuse `rsvps`:** its device tokens, guests, waitlist and the cron generator would all pick these rows up, and capacity there counts players, not teams.

```sql
-- Per-night overrides. No row = a regular night (event_settings / built-in rule, counts for points).
create table public.event_nights (
  session_date           date primary key,
  format                 text not null default 'individual',   -- 'individual' | 'fixed_pairs'
  counts_for_leaderboard boolean not null default true,
  capacity               integer not null,                      -- teams if fixed_pairs, players if individual
  timezone               text not null default 'America/Toronto',
  event_start_at         timestamptz not null,
  event_end_at           timestamptz not null,
  registration_open_at   timestamptz null,                      -- null = open now
  registration_cutoff_at timestamptz not null,
  updated_at timestamptz not null default now(),
  updated_by uuid null references auth.users (id) on delete set null,
  constraint event_nights_format check (format in ('individual', 'fixed_pairs')),
  constraint event_nights_wednesday check (extract(dow from session_date) = 3),
  constraint event_nights_capacity check (capacity between 1 and 100),
  constraint event_nights_start_before_end check (event_start_at < event_end_at),
  constraint event_nights_cutoff_by_start check (registration_cutoff_at <= event_start_at),
  constraint event_nights_open_before_cutoff check (registration_open_at is null or registration_open_at < registration_cutoff_at)
);
create table public.pair_teams (
  id           uuid primary key default gen_random_uuid(),
  session_date date not null references public.event_nights (session_date) on delete restrict,
  created_by   uuid null references auth.users (id) on delete set null,  -- the registering user
  added_by     uuid null references auth.users (id) on delete set null,  -- set when an admin created it
  created_at   timestamptz not null default now(),                       -- list order
  updated_at   timestamptz not null default now(),
  constraint pair_teams_id_date unique (id, session_date)
);
create table public.pair_team_members (
  team_id      uuid not null,
  session_date date not null,
  player_id    uuid not null references public.players (id) on delete cascade,
  slot         smallint not null check (slot in (1, 2)),   -- 1 = registrant
  primary key (team_id, slot),
  foreign key (team_id, session_date) references public.pair_teams (id, session_date) on delete cascade,
  constraint pair_members_one_team_per_night unique (session_date, player_id)
);
```

**Triggers:**
- `event_nights_before_write`:
  - stamps `updated_at` and `updated_by`;
  - checks that `timezone` is valid and that the local date of `event_start_at` is `session_date`;
  - raises **PR011** if capacity would drop below the current team count.
- `pair_team_members_exactly_two`: a deferred constraint trigger on insert and update. A team must have exactly two members at commit.
- `pair_team_members_after_delete`: deletes the parent team when a member goes, so a deleted player never leaves a half-team behind.
  - **Edit pairing must therefore `UPDATE` `player_id` in place, never delete and reinsert.**
- `rsvps_block_pair_nights`: BEFORE INSERT or UPDATE on `rsvps`. It raises **RV013** when `new.status = 'in'` and `event_nights.format = 'fixed_pairs'` for that date. Cancelling (`'out'`) is still allowed.
  - One small trigger covers `set_rsvp` and every `admin_*_rsvp`, so `set_rsvp` isn't copied again.

**Access** follows the repo's patterns:
- `event_nights` matches `event_settings`: public select, admin insert and update through RLS with `is_admin()`, column grants that leave out `updated_*`, and no delete.
- `pair_teams` and `pair_team_members` are **sealed** like `rsvps`: RLS on, no policies, everything revoked. They are reached only through the RPCs in section 4.

**Replace `court_assignment_due_sessions()`:** copy the body from `20261207`, adding `and not exists (select 1 from public.event_nights n where n.session_date = r.session_date and n.format = 'fixed_pairs')`.

**Seed (backfill)**, using `on conflict (session_date) do nothing`. For both `2026-12-23` and `2026-12-30`:
- `format 'fixed_pairs'`, `counts_for_leaderboard false`, `capacity 12`;
- start `(d + time '20:00') at time zone 'America/Toronto'` and end at `22:00`;
- cutoff = start - 24 h (Tue 8 PM), `registration_open_at null`.

No other data needs backfilling: standings are left alone and stay frozen, not reset.

**Pre-apply check:** at the end the migration should `raise notice` the number of `'in'` RSVPs on those dates. Existing rows are kept, not deleted. The admin removes them, or tells those players, through the admin RSVP list. Removing sets them to `'out'`, which the trigger allows.

**Rollback** (manual; export the tables first, because it loses registrations):
- `drop trigger trg_rsvps_block_pair_nights on public.rsvps`;
- drop the new functions;
- restore `court_assignment_due_sessions` from `20261207` section 6;
- `drop table public.pair_team_members, public.pair_teams, public.event_nights`.

Also update `supabase/checks/migration_status.sql` and `docs/deploy-checklist.md`.

### 4. API changes (Supabase RPCs plus the TS data layer)
The SQL functions are SECURITY DEFINER with `search_path = ''`. Each write takes `pg_advisory_xact_lock(hashtextextended('pairs:' || d, 0))` and then rechecks everything inside the lock (that is the last-spot race guard).

| RPC | Grant | Args | Returns |
|---|---|---|---|
| `get_pair_nights()` | anon, authenticated | none | rows of `session_date, format, counts_for_leaderboard, capacity, timezone, event_start_at, event_end_at, registration_open_at, registration_cutoff_at, team_count, server_now`, for nights with `event_end_at > now() - 30 days` |
| `get_pair_roster(p_session_date date)` | anon, authenticated | date | `jsonb {session_date, capacity, team_count, server_now, my_team_id, teams: [{team_id, created_at, players: [{player_id, name, avatar_url, slot}]}]}`. Names and photos only, no user ids. `my_team_id` = the team holding the caller's claimed player |
| `register_pair_team(p_session_date date, p_partner_id uuid)` | authenticated | | `jsonb {team_id, session_date, players: [...], team_count, capacity}` |
| `change_pair_partner(p_session_date date, p_partner_id uuid)` | authenticated | | same shape. Updates the *other* member in place, so the team keeps its place |
| `withdraw_pair_team(p_session_date date)` | authenticated | | `jsonb {team_id, withdrawn boolean, team_count}`. Idempotent |
| `admin_register_pair_team(p_session_date, p_player1_id, p_player2_id)` (Phase 2) | authenticated, needs `is_admin()` | | as register. Ignores the open time and cutoff |
| `admin_withdraw_pair_team(p_team_id uuid)` (Phase 2) | authenticated, needs `is_admin()` | | as withdraw. Ignores the cutoff |

**Validation order** (register; change follows the same steps from step 2):
1. The caller has a non-archived claimed player (`players.user_id = auth.uid()`). Otherwise **PR007**.
2. An `event_nights` row exists with `format = 'fixed_pairs'`. Otherwise **PR008**.
3. `now() >= registration_open_at` (**PR002**) and `now() < registration_cutoff_at` (**PR001**). Admin RPCs skip this step.
4. Partner ≠ caller (**PR005**). The partner exists and isn't archived (**PR006**).
5. After the lock:
   - the caller isn't already on a team (**PR004**);
   - the partner isn't either (**PR010**);
   - `team_count < capacity` (**PR003**). This check is skipped by change, which doesn't add a team.
6. Insert. If a `23505` on `pair_members_one_team_per_night` gets past these checks, it is re-raised as PR004 or PR010.

Withdraw or change with no team raises **PR009**. Non-admins calling an admin RPC get **42501**.

**TS layer** (follows `rsvpApi`):
- `src/types/pairs.ts`: `PairNight`, `PairTeam`, `PairRoster`, the `PairApi` interface, `PairErrorCode` (`CLOSED | NOT_OPEN_YET | FULL | ALREADY_ON_TEAM | PARTNER_ON_TEAM | SELF_PARTNER | PARTNER_UNAVAILABLE | NO_PLAYER | NOT_PAIR_NIGHT | NO_TEAM | FORBIDDEN | UNAVAILABLE | NETWORK | UNKNOWN`), and the messages.
- Implementations:
  - `src/data/pairNights.ts` (`supabasePairApi`);
  - `src/data/pairNightsDemo.ts` (localStorage, seeded with the same two nights);
  - `src/data/pairApi.ts` (picks between them).
- `src/utils/pairErrors.ts`: `toPairError` maps PR0xx, 42501, network errors, and PGRST202 / 42P01 (migration missing → `UNAVAILABLE`, so the tab is hidden).
- `src/types/rsvp.ts` and `utils/rsvpErrors.ts`: add `RV013` → `PAIR_NIGHT` ("This Wednesday is a Fixed Pairing Night. Register a team instead.").

### 5. UI changes
- **`App.tsx`:**
  - Add `'fixed-pairs'` to `View`.
  - Compute `TABS`, adding `['fixed-pairs', Handshake, 'Fixed Pairing']` only while `usePairNights().visibleNights.length > 0`.
  - If the tab vanishes while it is selected, fall back to `'leaderboard'`.
  - Move the tab logic into a small `useHomeTabs` hook so `App.tsx` stays near 150 lines.
- **New `src/components/pairs/`**, each under ~150 lines:
  - `FixedPairingView.tsx`: the tab body, with loading, error and empty states.
  - `PairNightToggle.tsx`: one pill per visible night, using the `WeekPillBar` style. The default is the earliest night that hasn't ended.
  - `PairNightHeader.tsx`: time slot from `formatEventRange(start, end, timezone)` in `lib/datetime.ts`, plus a capacity meter (`role="meter"`, "4 / 12 teams"). Shows "Full" when `team_count >= capacity`, and "Registration closes Tue 8:00 PM" or "Registration closed".
  - `TeamRegisterForm.tsx`:
    - **Player 1** is a read-only line with the `useMyPlayer()` name. **Player 2** is a `<select>` of active players sorted by name; players already on a team that night are disabled and marked "(on a team)", and you are left out. Then the "Register team" button.
    - Signed out: "Sign in to register" (opens `AuthModal`). Signed in with no claimed player: "Claim your player first", pointing to the leaderboard claim flow.
    - Demo mode: Player 1 is a select too, because `useMyPlayer` is null there.
  - `RegisteredTeamCard.tsx`: shown when `my_team_id` is set. It reads "Registered", shows the team name "A & B" (derived, not stored) and "2 spots confirmed", and has "Edit pairing" (inline partner select) and "Withdraw team" (`ModalShell` confirm). The buttons are disabled after the cutoff.
  - `PairTeamList.tsx`: a public numbered list of teams in `created_at` order, with avatars (`Avatar`), plus "N team spots remaining" or "Full".
- **Hooks:**
  - `usePairNights()`: loads `get_pair_nights` once, refreshes every 60 s and on focus, and corrects the clock with `server_now`. Returns `{ nights, visibleNights, holidayBreak, loading, error }`.
  - `usePairRegistration(sessionDate)`: the roster, polled every 30 s like `RSVP_POLL_MS` (the tables are sealed, so there's no Realtime), plus `register`, `changePartner` and `withdraw`. Changes show at once and roll back if the server refuses.
- **`RsvpDock.tsx`:**
  - Add a `pairNightDates: string[]` prop. Return null, spacer included, when `r.sessionDate` is in it. Keep this after all hooks, next to the existing `if (r.unavailable) return null`.
  - Phase 2 replaces this with a slim "Fixed Pairing Night: register a team" bar that opens the tab.
- **`components/leaderboard/HolidayBreakBanner.tsx`:**
  - Rendered in `LeaderboardView` between `SeasonHeader` and the intro text, when `holidayBreak` is set. It reads: "Holiday break: Dec 23 & Dec 30 are Fixed Pairing Nights. No season points. Regular play resumes Jan 6."
  - Its optional "Register a team" button calls `onOpenPairs`.
  - Standings render as they do today: frozen, not reset.
- **Admin:**
  - Phase 1: `AdminEventPage` shows a notice above `WeeklyEntryScreen` while a non-counting night is current: "Dec 23 is a Fixed Pairing Night. Don't record a season week."
  - Phase 2:
    - `components/admin/PairNightsPanel.tsx` on `AdminSetupPage`, with hooks `usePairNightsAdmin` and `utils/pairNightsForm.ts`. Per night it edits capacity (teams), format, counts for leaderboard, open and cutoff times (reuse `DateTimeField`), and "Add night".
    - An admin team list with Remove and Add team, using the `AdminRowActions` and `AdminAddPlayerPicker` patterns.
    - Hide "Generate now" on fixed-pair nights.

### 6. Leaderboard logic changes
- **No change to `weekly_scores`, `sync_player_leaderboard` or `season_leaderboard`.** Points exist only when an admin records a week number, and that isn't linked to dates. Nothing on these nights writes `weekly_scores`.
- `counts_for_leaderboard = false` drives:
  - the banner;
  - the admin "don't record a week" notice;
  - a confirm step in `WeeklyEntryScreen` (on `AdminEventPage`) when saving during a break.
- If weeks are ever linked to dates, the check goes in `saveWeekScores` and as a DB guard.
- `src/utils/pairNights.ts` holds the pure date logic, tested, with every function taking `now: Date`:
  - `getVisiblePairNights(nights, now)`: `format = 'fixed_pairs'`, `now < event_end_at`, and `now >= registration_open_at` (or no open time).
  - `getHolidayBreak(nights, now)`: groups non-counting nights 7 days apart into one break. Visible from `first start - BREAK_BANNER_LEAD_DAYS (14)` until the last `event_end_at`. Returns `{ dates, resumesOn }`, where `resumesOn` = last date + 7 (2027-01-06).
  - `defaultPairNight`, `teamSpotsLeft`, `teamName`.
  - Everything compares instants, and date labels use the night's `timezone` (Toronto). So the tab and banner disappear on their own at 10 PM Toronto on Dec 30.

### 7. Edge cases and decisions
| Case | Decision |
|---|---|
| Player on two teams the same night | DB: `UNIQUE (session_date, player_id)`. RPC: PR004 or PR010 inside the lock. UI: taken players are disabled in the dropdown |
| Own partner | RPC PR005. The unique constraint makes it impossible anyway. UI leaves you out of the list |
| Partner must exist | Partner = any **non-archived `players` row**, account not needed (PR006). Most of the roster has no account. **Open question** |
| Partner confirmation | None: registering confirms both spots at once. **Open question** |
| Individual RSVP on a pair night | Hidden in the UI (`RsvpDock`). Refused by the DB trigger with RV013, including admin RSVP adds. Cron skips these dates |
| Edit or withdraw after closing | Refused with PR001 after `registration_cutoff_at`. Buttons are disabled. Admins can still change things (Phase 2 RPCs) |
| Capacity full | "Full" badge, form disabled, PR003 → "That was the last spot. Someone just took it." **No waitlist** (open question) |
| Race on the last spot | Per-night advisory lock, then count < capacity inside the lock. The unique constraint backs it up. The client rolls back and refetches |
| Admin lowers capacity below the team count | Refused with PR011 |
| A member is archived or deleted | Archived: the team stays and is listed (admin can remove it). Deleted: the whole team is removed (member delete trigger) |
| Partner later claims their account | They see the Registered card too (`my_team_id` matches either member) and can edit or withdraw |
| Time zone | All instants are `timestamptz`, seeded with `at time zone 'America/Toronto'`. Display uses the night's `timezone` through `lib/datetime.ts`. Nothing uses the viewer's zone |
| Migration not applied yet | `toPairError` → `UNAVAILABLE`, and the tab, banner and dock change all stay off |
| Existing Dec 23 RSVPs | Kept. The migration reports how many, and the admin clears them |

### 8. Implementation phases
**Phase 1: MVP (live by Sat Dec 19)**
- [x] Migration `20261213000000_fixed_pair_nights.sql`: tables, triggers, RPCs, the RV013 trigger, the `court_assignment_due_sessions` exclusion and the seed. Add `supabase/tests/fixed_pair_nights.sql`. The user applies it on staging, then prod.
- [x] `types/pairs.ts`, `data/pairNights.ts`, `data/pairNightsDemo.ts`, `data/pairApi.ts`, `utils/pairErrors.ts`, and RV013 in the RSVP error map.
- [x] `utils/pairNights.ts` with tests (visibility, break grouping, resume date, spots left).
- [x] `usePairNights` and `usePairRegistration` (optimistic with rollback, 30 s poll).
- [x] `FixedPairingView`, `PairNightToggle`, `PairNightHeader`, `TeamRegisterForm`, `RegisteredTeamCard` and `PairTeamList`, plus the tab in `App.tsx`.
- [x] `HolidayBreakBanner` in `LeaderboardView`.
- [x] `RsvpDock` hidden on pair nights, and the admin "don't record a week" notice on `AdminEventPage`.
- [x] `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run test:db` on staging. Then run the manual QA below and push `main`. (Phase 1 applied, user-confirmed 2026-12-17.)

Decisions made while building Phase 1 (where the plan was open or contradicted itself):
- `withdraw_pair_team` with no team is idempotent (`withdrawn: false`); only `change_pair_partner` raises PR009.
- PR011 also refuses switching a night away from `fixed_pairs` while it has teams. The `event_nights` and team triggers are SECURITY DEFINER (admins write as `authenticated`, which cannot read the sealed tables).
- RV013 fires only on a change *to* `'in'`, so kept `'in'` rows stay updatable (set_rsvp's IP-hash cleanup updates them).
- The tab shows as soon as a night exists when `registration_open_at` is null. The banner waits until 14 days before. The admin notice shows from 6 days before a non-counting night until 6 days after it ends.
- `RsvpDock` takes `pairNightDates` (every `fixed_pairs` night, not only visible ones) and renders nothing while it is `null` (loading).
- The banner's "Register a team" button (listed for Phase 2) is already wired.
- **Deploy order: the app first, then the migration.** The new app works before the migration (no tab); the old app would keep offering an RSVP bar the DB refuses.
- The RSVP SQL tests that use "the next Wednesday" (`rsvps`, `rsvp_abuse_limits`, `admin_rsvps`, `admin_rename_guest_rsvp`, `audit_gaps`) clear `event_nights` inside their transaction, so they still pass during the break.

**Phase 2: admin and polish (implemented, user-confirmed 2026-12-17)**
- [x] `admin_register_pair_team` and `admin_withdraw_pair_team` in a new migration `20261214000000_pair_nights_admin.sql` (20261213 is applied, so it isn't edited), with `supabase/tests/pair_nights_admin.sql`. Added to `migration_status.sql` and `docs/deploy-checklist.md` (row 27).
- [x] `PairNightsPanel` + `PairNightForm` on `AdminSetupPage` (capacity, format, counts, times, add night), with `usePairNightsAdmin`, `usePairNightForm` and `utils/pairNightsForm.ts` (tested).
- [x] Admin team list (`AdminPairTeams`, `AdminAddPairTeamForm`, `useAdminPairTeams`) on `AdminEventPage` for coming pair nights. "Generate now" is replaced by a note on them (`CourtAssignmentsSettings` takes `pairNightDates`).
- [x] `PairNightDockBar`: the RSVP dock's replacement on a pair night, with "Register a team" (`RsvpDock` `onOpenPairs`). The banner button was already wired in Phase 1.
- [x] 5 s undo for withdraw (`usePairRegistration.withdrawWithUndo`, Undo toast in `FixedPairingView`). A "Fixed Pairing Nights & Holiday Breaks" section in `src/content/rules.ts`.
- [x] CLAUDE.md main sections updated.
- [x] `20261214000000_pair_nights_admin.sql` applied (user-confirmed 2026-12-17).
- [ ] Manual QA of the admin panel and team list.

Decisions made while building Phase 2:
- `PairApi` gained `saveNight`, `adminRegister` and `adminWithdraw`, so the demo shares one set of nights (now editable and kept in localStorage under `wendy_pair_nights_demo`).
- Nights are saved straight to `event_nights` (no RPC). `validateNightInput` mirrors the table checks and trigger before the round trip; `toNightSaveError` maps 23505 → `NIGHT_EXISTS`, 23514/22023 → `INVALID`, PR011 → `TEAMS_REGISTERED`.
- A night's date can't change in the form (teams hang off it): add a new night instead. There is still no delete: switch a night back to individual + awards points.
- `admin_withdraw_pair_team` on a team that is already gone returns `team_count = null` (its night is unknown).
- Admin team errors are reworded for admins (`adminPairMessage`: "Player 1 is already on a team…").
- Admin Add waits for the server (it picks the team's place); Remove is optimistic with rollback.
- Withdraw keeps its confirm dialog *and* gets the undo, since it also drops the partner. Registering inside the undo window sends the withdraw first.
- The holiday banner says "no-points nights" when a break includes an individual night (`HolidayBreak.allFixedPairs`).
- Saving a night fires `pair-nights-changed` on `window`, so every `usePairNights` on the page refetches.
- The optional confirm step is in: `WeeklyEntryScreen` takes `breakNights` (from `AdminEventPage`, the same nights as the notice) and asks through `weekly/BreakSaveConfirm` before saving. `AdminResultsPage` doesn't pass it, so corrections there save straight away.

**Change 2026-12-17 (organizers' choice): teams sign up in the group chat, not on the site.**
- One player per team votes in the group chat poll, then comments with both names. No account or claimed player is needed. Admins add the teams through the admin team list.
- "Register a team" (holiday banner and `PairNightDockBar`) opens `pairs/PairRegistrationButton`'s dialog with the steps, plus "See the teams". The Fixed Pairing tab shows the same steps (`PairRegistrationInfo`) instead of `TeamRegisterForm` / `RegisteredTeamCard`, and still lists the teams.
- The copy lives in `src/content/pairRegistration.ts`. The Rules section and the RV013 message say the same.
- The on-site flow is kept behind `FixedPairingView`'s `selfRegistration` prop (off in the app, on in the tests). The `register_pair_team` RPCs are unchanged, so a player with a claimed name could still call them directly.

**Later (not this feature):** fold `event_settings` into `event_nights` (`format = 'individual'` rows), so every night is configured in one place.

### 9. Testing plan
- **Unit (vitest):**
  - `utils/pairNights.test.ts`: tab visible before and after Dec 30 22:00 Toronto, a viewer in another zone, the break grouping, `resumesOn` = 2027-01-06, and spots left at 0, 1 and over capacity.
  - `utils/pairErrors.test.ts`: every PR0xx, 23505, PGRST202 and network errors.
  - Partner-option filtering: leaves out self, disables taken players and archived players.
- **Demo API (`data/pairNightsDemo.test.ts`):** capacity is enforced, a player can't join two teams, editing keeps the team's place, and withdraw is idempotent.
- **Hooks and components (testing-library, demo API injected):**
  - `usePairRegistration.test.tsx`: register, change and withdraw happy paths, plus rollback on FULL, CLOSED and PARTNER_ON_TEAM.
  - `FixedPairing.test.tsx`: tab shown or hidden by date, date toggle switches the roster, form, then Registered card, then withdraw.
  - Banner shown in `LeaderboardView` and hidden after the break. `RsvpDock` hidden on a pair night.
- **SQL (`supabase/tests/fixed_pair_nights.sql`, rolled back):**
  - register, change and withdraw as a claimed user;
  - PR001, PR002, PR003, PR004, PR005, PR006, PR007, PR008, PR009, PR010 and PR011;
  - anon can read the roster but can't read the tables;
  - RV013 from `set_rsvp` and `admin_add_rsvp`, with `'out'` still allowed;
  - `court_assignment_due_sessions` skips pair nights;
  - deleting a player removes their team, and a team can't commit with one member.
- **Manual QA (staging, then prod):**
  - [ ] Signed out: the tab shows both nights, the roster and "Sign in to register". No RSVP dock for Dec 23.
  - [ ] Claimed user: register with a partner. Both names appear, the count goes up and the card shows.
  - [ ] Edit the partner: the team keeps its place. Withdraw: the spot frees up.
  - [ ] Pick a partner who is already on a team: disabled in the UI, and the server refuses it if forced.
  - [ ] Two browsers race for the last spot: one succeeds and one sees "Full" after rolling back.
  - [ ] Banner text and dates are right on phone and desktop. Standings are unchanged.
  - [ ] Set the device clock and zone elsewhere: times still read 8:00-10:00 PM Toronto.
  - [ ] After Dec 30 10 PM (or with an edited `event_end_at` on staging), the tab, banner and notice are gone and the Jan 6 RSVP dock is back.

### 10. Open questions for the product owner
1. **Partner confirmation:** should the partner have to accept? Default: no.
2. **Partners without accounts:** can Player 2 be any roster player (default), only signed-in players, or also a new guest name?
3. **Waitlist** when 12 teams are full? Default: none, just "Full".
4. **Registration window:** open now (default), and close 24 h before (Tue 8 PM) like RSVPs, or later (e.g. Wed 6 PM)?
5. **Match format:** round robin, bracket, or the same up/down courts with fixed partners? Do we need court assignments for teams?
6. **Existing Dec 23 RSVPs:** individual RSVPs are open now. Clear them and message those players, or convert them?
7. **Team names:** "A & B" (default) or a custom name?
8. **Who manages a team:** either member (default) or only the person who registered?
9. **Jan 6:** does the same 2026 season continue (default), or does a new season start?
