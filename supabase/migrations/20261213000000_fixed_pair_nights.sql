-- Fixed Pairing Nights (holiday break): per-night overrides, and team-of-two registration for the
-- nights that use it. Idempotent. NOT applied automatically; run it yourself in the Supabase SQL
-- Editor (staging first), then run supabase/tests/fixed_pair_nights.sql.
--
-- APPLY ORDER: after 20261211000000_rsvp_cutoff_24h.sql and 20261212000000_leaderboard_realtime.sql.
-- Needs 20261207000000_court_assignment_generation.sql (court_assignment_due_sessions is replaced).
--
-- Deploy: ship the app that has the Fixed Pairing tab FIRST, then apply this. That app shows no tab
-- and keeps the RSVP bar until this is applied; the older app would keep offering an RSVP bar that
-- this migration makes the database refuse (RV013) on Dec 23 and Dec 30.
--
-- What it adds
--   * event_nights: one row per Wednesday that differs from a regular night. No row = a regular
--     night (event_settings / the built-in rule, counts for points). Public read, admin write,
--     no delete. Seeded with 2026-12-23 and 2026-12-30 as Fixed Pairing Nights: 12 teams,
--     8-10 PM Toronto, registration closes 24 hours before (Tuesday 8 PM), no season points.
--   * pair_teams + pair_team_members: the registered teams. Sealed like rsvps (RLS on, no
--     policies, no grants); reached only through the SECURITY DEFINER functions below.
--   * get_pair_nights, get_pair_roster (anon + signed in), register_pair_team,
--     change_pair_partner, withdraw_pair_team (signed in, with a claimed player).
--
-- Design notes
--   * Team + member tables rather than player1_id / player2_id: "one team per player per night"
--     is then a plain UNIQUE (session_date, player_id), which blocks races without a lock and
--     also makes "partner = yourself" impossible. Postgres cannot enforce uniqueness across two
--     columns of one row.
--   * A team has exactly two members at commit (deferred constraint triggers). Deleting a member
--     (a player is deleted) deletes the whole team, so there is never a half-team. Editing a
--     pairing therefore UPDATEs player_id in place; it never deletes and reinserts.
--   * rsvps is not reused: its device tokens, guests, waitlist and the cron generator would all
--     pick these rows up, and its capacity counts players, not teams. Instead a trigger on rsvps
--     refuses a NEW 'in' on a Fixed Pairing Night (RV013). Cancelling is still allowed, and rows
--     that are already 'in' can still be updated (the IP-hash cleanup in set_rsvp touches them).
--   * The cron job's court_assignment_due_sessions skips Fixed Pairing Nights.
--   * Every write takes pg_advisory_xact_lock('pairs:' || date) and rechecks inside the lock, so
--     two people cannot take the last spot. An admin's capacity change takes the same lock.
--   * Points: nothing here writes weekly_scores. counts_for_leaderboard only drives the UI.
--   * Existing individual RSVPs on these dates are kept. The notice at the end says how many;
--     an admin removes them from the RSVP list (setting 'out' is allowed).
--
-- Error codes (SQLSTATE):
--   PR001 registration closed (cutoff passed)   PR002 registration not open yet
--   PR003 every team spot is taken              PR004 you are already on a team that night
--   PR005 your partner cannot be you            PR006 partner missing or archived
--   PR007 no claimed (active) player            PR008 not a Fixed Pairing Night
--   PR009 you have no team that night (change)  PR010 your partner is already on a team
--   PR011 capacity below the registered teams, or format changed while teams exist
--   RV013 (rsvps) individual RSVP on a Fixed Pairing Night
--
-- ROLLBACK (run manually; export pair_teams / pair_team_members first, registrations are lost):
--   drop trigger if exists trg_rsvps_block_pair_nights on public.rsvps;
--   drop function if exists public.rsvps_block_pair_nights(), public.get_pair_nights(),
--     public.get_pair_roster(date), public.register_pair_team(date, uuid),
--     public.change_pair_partner(date, uuid), public.withdraw_pair_team(date),
--     public.pair_my_player(), public.pair_team_players(uuid), public.pair_night_for_write(date),
--     public.pair_check_partner(uuid, uuid), public.pair_lock(date);
--   -- then re-run section 6 (court_assignment_due_sessions) of 20261207000000_court_assignment_generation.sql
--   drop table if exists public.pair_team_members, public.pair_teams, public.event_nights;
--   drop function if exists public.event_nights_before_write(), public.pair_team_members_exactly_two(),
--     public.pair_teams_exactly_two(), public.pair_team_members_after_delete();

begin;

-- 0. Preconditions ---------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Apply 20261118000000_profiles_foundation.sql first (public.is_admin() is missing)';
  end if;
  if to_regclass('public.rsvps') is null then
    raise exception 'Apply 20261124000000_rsvps.sql first';
  end if;
  if to_regprocedure('public.court_assignment_due_sessions(timestamptz)') is null then
    raise exception 'Apply 20261207000000_court_assignment_generation.sql first';
  end if;
  if (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'players'
         and column_name in ('archived_at', 'user_id', 'avatar_url')) < 3 then
    raise exception 'Apply the player_admin, player_claims and player_avatars migrations first';
  end if;
end $$;

-- 1. Tables ------------------------------------------------------------------------------
-- Per-night overrides. No row = a regular night (event_settings / built-in rule, counts for points).
create table if not exists public.event_nights (
  session_date           date primary key,
  format                 text not null default 'individual',   -- 'individual' | 'fixed_pairs'
  counts_for_leaderboard boolean not null default true,
  capacity               integer not null,                      -- teams if fixed_pairs, players if individual
  timezone               text not null default 'America/Toronto',
  event_start_at         timestamptz not null,
  event_end_at           timestamptz not null,
  registration_open_at   timestamptz null,                      -- null = open now
  registration_cutoff_at timestamptz not null,
  updated_at             timestamptz not null default now(),
  updated_by             uuid null references auth.users (id) on delete set null,
  constraint event_nights_format check (format in ('individual', 'fixed_pairs')),
  constraint event_nights_wednesday check (extract(dow from session_date) = 3),
  constraint event_nights_capacity check (capacity between 1 and 100),
  constraint event_nights_start_before_end check (event_start_at < event_end_at),
  constraint event_nights_cutoff_by_start check (registration_cutoff_at <= event_start_at),
  constraint event_nights_open_before_cutoff
    check (registration_open_at is null or registration_open_at < registration_cutoff_at)
);

create table if not exists public.pair_teams (
  id           uuid primary key default gen_random_uuid(),
  session_date date not null references public.event_nights (session_date) on delete restrict,
  created_by   uuid null references auth.users (id) on delete set null,  -- the registering user
  added_by     uuid null references auth.users (id) on delete set null,  -- set when an admin created it
  created_at   timestamptz not null default now(),                       -- list order
  updated_at   timestamptz not null default now(),
  constraint pair_teams_id_date unique (id, session_date)
);

create index if not exists pair_teams_list_idx on public.pair_teams (session_date, created_at, id);

create table if not exists public.pair_team_members (
  team_id      uuid not null,
  session_date date not null,
  player_id    uuid not null references public.players (id) on delete cascade,
  slot         smallint not null,   -- 1 = the registrant
  constraint pair_team_members_pkey primary key (team_id, slot),
  constraint pair_team_members_slot check (slot in (1, 2)),
  constraint pair_team_members_team_fk foreign key (team_id, session_date)
    references public.pair_teams (id, session_date) on delete cascade,
  constraint pair_members_one_team_per_night unique (session_date, player_id)
);

-- Deleting a player cascades here; this keeps that from scanning the table.
create index if not exists pair_team_members_player_idx on public.pair_team_members (player_id);

-- 2. Locks and lookups (not API endpoints) -----------------------------------------------
-- One writer per night at a time: registrations, changes, withdrawals and capacity edits.
create or replace function public.pair_lock(p_session date) returns void
language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('pairs:' || p_session::text, 0))
$$;

-- The caller's claimed, active player, or null.
create or replace function public.pair_my_player() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.players p
   where p.user_id = (select auth.uid()) and p.archived_at is null
   order by p.id
   limit 1
$$;

-- A team's two players, registrant first: [{player_id, name, avatar_url, slot}].
create or replace function public.pair_team_players(p_team uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'player_id', p.id,
           'name', p.name,
           'avatar_url', coalesce(pr.avatar_url, p.avatar_url),
           'slot', m.slot) order by m.slot), '[]'::jsonb)
    from public.pair_team_members m
    join public.players p on p.id = m.player_id
    left join public.profiles pr on pr.id = p.user_id
   where m.team_id = p_team
$$;

-- 3. Triggers ----------------------------------------------------------------------------
-- Trigger functions that read the sealed team tables are SECURITY DEFINER: an admin edits
-- event_nights (and deletes players) as `authenticated`, which has no access to them.

-- event_nights: stamp the editor, check the zone and the date, and never strand a team.
create or replace function public.event_nights_before_write()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  teams integer;
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());   -- null when run from the SQL editor / service role
  if not exists (select 1 from pg_catalog.pg_timezone_names n where n.name = new.timezone) then
    raise exception 'Unknown time zone: %', new.timezone using errcode = '22023';
  end if;
  if (new.event_start_at at time zone new.timezone)::date <> new.session_date then
    raise exception 'The event must start on its own date (%) in %', new.session_date, new.timezone
      using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    -- Same lock as registration, so a capacity cut cannot race a team taking a spot.
    perform pg_advisory_xact_lock(hashtextextended('pairs:' || new.session_date::text, 0));
    select count(*) into teams from public.pair_teams t where t.session_date = new.session_date;
    if teams > 0 and new.format <> 'fixed_pairs' then
      raise exception 'This night has % registered team(s); remove them before changing the format', teams
        using errcode = 'PR011';
    end if;
    if new.format = 'fixed_pairs' and new.capacity < teams then
      raise exception 'Capacity % is below the % team(s) already registered', new.capacity, teams
        using errcode = 'PR011';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_event_nights_before_write on public.event_nights;
create trigger trg_event_nights_before_write
  before insert or update on public.event_nights
  for each row execute function public.event_nights_before_write();

-- A team has exactly two members at commit. Checked from both tables, so a team inserted with
-- no members at all is caught too. A team deleted in the same transaction is fine.
create or replace function public.pair_team_members_exactly_two()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.pair_teams t where t.id = new.team_id)
     and (select count(*) from public.pair_team_members m where m.team_id = new.team_id) <> 2 then
    raise exception 'A team needs exactly two players' using errcode = '23514';
  end if;
  return null;
end;
$$;

create or replace function public.pair_teams_exactly_two()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.pair_teams t where t.id = new.id)
     and (select count(*) from public.pair_team_members m where m.team_id = new.id) <> 2 then
    raise exception 'A team needs exactly two players' using errcode = '23514';
  end if;
  return null;
end;
$$;

drop trigger if exists trg_pair_team_members_exactly_two on public.pair_team_members;
create constraint trigger trg_pair_team_members_exactly_two
  after insert or update on public.pair_team_members
  deferrable initially deferred
  for each row execute function public.pair_team_members_exactly_two();

drop trigger if exists trg_pair_teams_exactly_two on public.pair_teams;
create constraint trigger trg_pair_teams_exactly_two
  after insert on public.pair_teams
  deferrable initially deferred
  for each row execute function public.pair_teams_exactly_two();

-- A member leaving (their player was deleted) takes the team with them.
create or replace function public.pair_team_members_after_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.pair_teams t where t.id = old.team_id;
  return null;
end;
$$;

drop trigger if exists trg_pair_team_members_after_delete on public.pair_team_members;
create trigger trg_pair_team_members_after_delete
  after delete on public.pair_team_members
  for each row execute function public.pair_team_members_after_delete();

drop trigger if exists trg_pair_teams_touch_updated_at on public.pair_teams;
create trigger trg_pair_teams_touch_updated_at
  before update on public.pair_teams
  for each row execute function public.touch_updated_at();

-- rsvps: no new individual 'in' on a Fixed Pairing Night. Covers set_rsvp and every admin_*_rsvp.
-- Only a change TO 'in' is refused: rows already 'in' (kept from before this migration) may still
-- be updated, e.g. by set_rsvp's IP-hash cleanup or an admin rename, and anyone may go 'out'.
create or replace function public.rsvps_block_pair_nights()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = 'in'
     and (tg_op = 'INSERT' or old.status is distinct from 'in')
     and exists (select 1 from public.event_nights n
                  where n.session_date = new.session_date and n.format = 'fixed_pairs') then
    raise exception 'This Wednesday is a Fixed Pairing Night: register a team instead'
      using errcode = 'RV013';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_rsvps_block_pair_nights on public.rsvps;
create trigger trg_rsvps_block_pair_nights
  before insert or update on public.rsvps
  for each row execute function public.rsvps_block_pair_nights();

revoke all on function public.event_nights_before_write(), public.pair_team_members_exactly_two(),
  public.pair_teams_exactly_two(), public.pair_team_members_after_delete(),
  public.rsvps_block_pair_nights(), public.pair_lock(date), public.pair_my_player(),
  public.pair_team_players(uuid)
  from public, anon, authenticated;

-- 4. Access ------------------------------------------------------------------------------
-- event_nights: like event_settings. Public read, admin insert / update, no delete.
-- (select is_admin()) runs once per query, not per row (see 20261205000000_db_cleanup.sql).
alter table public.event_nights enable row level security;
revoke all on public.event_nights from public, anon, authenticated;
grant select on public.event_nights to anon, authenticated;
-- Column grants keep updated_at / updated_by out of reach (the trigger owns them). The date is
-- the key teams hang off, so it is set once and never updated.
grant insert (session_date, format, counts_for_leaderboard, capacity, timezone, event_start_at,
              event_end_at, registration_open_at, registration_cutoff_at)
  on public.event_nights to authenticated;
grant update (format, counts_for_leaderboard, capacity, timezone, event_start_at,
              event_end_at, registration_open_at, registration_cutoff_at)
  on public.event_nights to authenticated;

drop policy if exists event_nights_select on public.event_nights;
create policy event_nights_select on public.event_nights
  for select to anon, authenticated using (true);

drop policy if exists event_nights_admin_insert on public.event_nights;
create policy event_nights_admin_insert on public.event_nights
  for insert to authenticated with check ((select public.is_admin()));

drop policy if exists event_nights_admin_update on public.event_nights;
create policy event_nights_admin_update on public.event_nights
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Teams: sealed. RLS with no policies is a second lock if a grant ever came back.
alter table public.pair_teams enable row level security;
alter table public.pair_team_members enable row level security;
revoke all on public.pair_teams, public.pair_team_members from public, anon, authenticated;

-- 5. Reads -------------------------------------------------------------------------------
-- Nights that have not been over for more than 30 days, with the team count and server clock.
create or replace function public.get_pair_nights()
returns table (
  session_date date, format text, counts_for_leaderboard boolean, capacity integer, timezone text,
  event_start_at timestamptz, event_end_at timestamptz, registration_open_at timestamptz,
  registration_cutoff_at timestamptz, team_count integer, server_now timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select n.session_date, n.format, n.counts_for_leaderboard, n.capacity, n.timezone,
         n.event_start_at, n.event_end_at, n.registration_open_at, n.registration_cutoff_at,
         (select count(*) from public.pair_teams t where t.session_date = n.session_date)::integer,
         now()
    from public.event_nights n
   where n.event_end_at > now() - interval '30 days'
   order by n.session_date
$$;

-- One night's teams in registration order: names and photos only, no user ids.
-- my_team_id is the team holding the caller's claimed player (either member), else null.
create or replace function public.get_pair_roster(p_session_date date)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  n    public.event_nights%rowtype;
  me   uuid := public.pair_my_player();
  mine uuid;
begin
  select * into n from public.event_nights x where x.session_date = p_session_date and x.format = 'fixed_pairs';
  if not found then
    raise exception 'That is not a Fixed Pairing Night' using errcode = 'PR008';
  end if;
  if me is not null then
    select m.team_id into mine from public.pair_team_members m
     where m.session_date = p_session_date and m.player_id = me;
  end if;
  return jsonb_build_object(
    'session_date', n.session_date,
    'capacity', n.capacity,
    'team_count', (select count(*) from public.pair_teams t where t.session_date = n.session_date),
    'server_now', now(),
    'my_team_id', mine,
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object(
               'team_id', t.id,
               'created_at', t.created_at,
               'players', public.pair_team_players(t.id)) order by t.created_at, t.id)
        from public.pair_teams t where t.session_date = n.session_date), '[]'::jsonb));
end;
$$;

-- 6. Writes ------------------------------------------------------------------------------
-- Steps 1-3 of every write: who is calling, is it a Fixed Pairing Night, is registration open.
-- Returns the night. Raises PR007 / PR008 / PR002 / PR001.
create or replace function public.pair_night_for_write(p_session date)
returns public.event_nights
language plpgsql stable security definer set search_path = ''
as $$
declare
  n public.event_nights%rowtype;
begin
  if public.pair_my_player() is null then
    raise exception 'Claim your player before registering a team' using errcode = 'PR007';
  end if;
  select * into n from public.event_nights x where x.session_date = p_session and x.format = 'fixed_pairs';
  if not found then
    raise exception 'That is not a Fixed Pairing Night' using errcode = 'PR008';
  end if;
  if n.registration_open_at is not null and now() < n.registration_open_at then
    raise exception 'Registration has not opened yet' using errcode = 'PR002';
  end if;
  if now() >= n.registration_cutoff_at then
    raise exception 'Registration is closed' using errcode = 'PR001';
  end if;
  return n;
end;
$$;

-- Step 4: the partner is someone else, and an active roster player (no account needed).
create or replace function public.pair_check_partner(p_me uuid, p_partner uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_partner is null or p_partner = p_me then
    raise exception 'Your partner must be another player' using errcode = 'PR005';
  end if;
  if not exists (select 1 from public.players p where p.id = p_partner and p.archived_at is null) then
    raise exception 'That partner is not available' using errcode = 'PR006';
  end if;
end;
$$;

-- Registers the caller's claimed player with a partner. Both spots are confirmed at once.
-- Returns {team_id, session_date, players, team_count, capacity}.
create or replace function public.register_pair_team(p_session_date date, p_partner_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  n     public.event_nights%rowtype := public.pair_night_for_write(p_session_date);
  me    uuid := public.pair_my_player();
  team  uuid;
  teams integer;
begin
  perform public.pair_check_partner(me, p_partner_id);

  perform public.pair_lock(p_session_date);
  -- Re-read inside the lock: an admin may have just changed the night.
  n := public.pair_night_for_write(p_session_date);

  if exists (select 1 from public.pair_team_members m where m.session_date = p_session_date and m.player_id = me) then
    raise exception 'You are already on a team that night' using errcode = 'PR004';
  end if;
  if exists (select 1 from public.pair_team_members m where m.session_date = p_session_date and m.player_id = p_partner_id) then
    raise exception 'Your partner is already on a team that night' using errcode = 'PR010';
  end if;
  select count(*) into teams from public.pair_teams t where t.session_date = p_session_date;
  if teams >= n.capacity then
    raise exception 'Every team spot is taken' using errcode = 'PR003';
  end if;

  begin
    insert into public.pair_teams (session_date, created_by, created_at)
    values (p_session_date, (select auth.uid()), clock_timestamp())
    returning id into team;
    insert into public.pair_team_members (team_id, session_date, player_id, slot)
    values (team, p_session_date, me, 1), (team, p_session_date, p_partner_id, 2);
  exception when unique_violation then
    -- Cannot happen under the lock; kept so a regression gives the right message.
    if exists (select 1 from public.pair_team_members m where m.session_date = p_session_date and m.player_id = me) then
      raise exception 'You are already on a team that night' using errcode = 'PR004';
    end if;
    raise exception 'Your partner is already on a team that night' using errcode = 'PR010';
  end;

  return jsonb_build_object(
    'team_id', team, 'session_date', p_session_date, 'players', public.pair_team_players(team),
    'team_count', teams + 1, 'capacity', n.capacity);
end;
$$;

-- Swaps the caller's partner, in place: the team keeps its id and its place in the list.
-- Same shape as register. Picking the partner you already have changes nothing.
create or replace function public.change_pair_partner(p_session_date date, p_partner_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  n     public.event_nights%rowtype := public.pair_night_for_write(p_session_date);
  me    uuid := public.pair_my_player();
  mine  public.pair_team_members%rowtype;
  other public.pair_team_members%rowtype;
begin
  perform public.pair_check_partner(me, p_partner_id);

  perform public.pair_lock(p_session_date);
  n := public.pair_night_for_write(p_session_date);

  select * into mine from public.pair_team_members m
   where m.session_date = p_session_date and m.player_id = me;
  if not found then
    raise exception 'You have no team that night' using errcode = 'PR009';
  end if;
  select * into other from public.pair_team_members m
   where m.team_id = mine.team_id and m.slot <> mine.slot;

  if other.player_id is distinct from p_partner_id then
    if exists (select 1 from public.pair_team_members m
                where m.session_date = p_session_date and m.player_id = p_partner_id) then
      raise exception 'Your partner is already on a team that night' using errcode = 'PR010';
    end if;
    begin
      update public.pair_team_members m set player_id = p_partner_id
       where m.team_id = other.team_id and m.slot = other.slot;
    exception when unique_violation then
      raise exception 'Your partner is already on a team that night' using errcode = 'PR010';
    end;
    update public.pair_teams t set updated_at = now() where t.id = mine.team_id;
  end if;

  return jsonb_build_object(
    'team_id', mine.team_id, 'session_date', p_session_date,
    'players', public.pair_team_players(mine.team_id),
    'team_count', (select count(*) from public.pair_teams t where t.session_date = p_session_date),
    'capacity', n.capacity);
end;
$$;

-- Withdraws the caller's team (both players). Idempotent: with no team, withdrawn = false.
-- Returns {team_id, withdrawn, team_count}.
create or replace function public.withdraw_pair_team(p_session_date date)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  n    public.event_nights%rowtype := public.pair_night_for_write(p_session_date);
  me   uuid := public.pair_my_player();
  team uuid;
begin
  perform public.pair_lock(p_session_date);
  n := public.pair_night_for_write(p_session_date);

  select m.team_id into team from public.pair_team_members m
   where m.session_date = p_session_date and m.player_id = me;
  if team is not null then
    delete from public.pair_teams t where t.id = team;
  end if;

  return jsonb_build_object(
    'team_id', team, 'withdrawn', team is not null,
    'team_count', (select count(*) from public.pair_teams t where t.session_date = p_session_date));
end;
$$;

revoke all on function public.pair_night_for_write(date), public.pair_check_partner(uuid, uuid)
  from public, anon, authenticated;

revoke all on function public.get_pair_nights(), public.get_pair_roster(date),
  public.register_pair_team(date, uuid), public.change_pair_partner(date, uuid),
  public.withdraw_pair_team(date)
  from public, anon, authenticated;
grant execute on function public.get_pair_nights(), public.get_pair_roster(date) to anon, authenticated;
grant execute on function public.register_pair_team(date, uuid), public.change_pair_partner(date, uuid),
  public.withdraw_pair_team(date) to authenticated;

-- 7. The cron job skips Fixed Pairing Nights ----------------------------------------------
-- As in 20261207000000 section 6, plus the last "not exists".
create or replace function public.court_assignment_due_sessions(p_now timestamptz default now())
returns setof date
language sql
stable
set search_path = ''
as $$
  select distinct r.session_date
    from public.rsvps r
    left join public.event_assignment_meta m on m.session_date = r.session_date
   where r.status = 'in'
     and r.session_date between (p_now at time zone 'America/Toronto')::date - 7
                            and (p_now at time zone 'America/Toronto')::date + 7
     and p_now >= public.rsvp_cutoff_at(r.session_date)
     and p_now < public.rsvp_live_end(r.session_date)
     and coalesce(m.state, 'none') = 'none'
     and exists (select 1 from public.event_court_settings s where s.session_date <= r.session_date)
     and not exists (select 1 from public.event_nights n
                      where n.session_date = r.session_date and n.format = 'fixed_pairs')
   order by 1
$$;

revoke all on function public.court_assignment_due_sessions(timestamptz) from public, anon, authenticated;

-- 8. Seed: the holiday break ---------------------------------------------------------------
-- Skipped for a date that already has a row, so re-running never overwrites an admin's edits.
insert into public.event_nights (session_date, format, counts_for_leaderboard, capacity, timezone,
                                 event_start_at, event_end_at, registration_open_at, registration_cutoff_at)
select d, 'fixed_pairs', false, 12, 'America/Toronto',
       (d + time '20:00') at time zone 'America/Toronto',
       (d + time '22:00') at time zone 'America/Toronto',
       null,
       ((d + time '20:00') at time zone 'America/Toronto') - interval '24 hours'
  from (values (date '2026-12-23'), (date '2026-12-30')) as s(d)
on conflict (session_date) do nothing;

-- 9. Report individual RSVPs already on those nights (kept, not deleted) ----------------------
do $$
declare
  rec record;
begin
  for rec in
    select n.session_date, count(r.id) as ins
      from public.event_nights n
      left join public.rsvps r on r.session_date = n.session_date and r.status = 'in'
     where n.format = 'fixed_pairs'
     group by n.session_date
     order by n.session_date
  loop
    raise notice 'Fixed Pairing Night %: % individual RSVP(s) still ''in''. Remove them in Admin > Event (RSVP list) or tell those players.',
      rec.session_date, rec.ins;
  end loop;
end $$;

commit;
