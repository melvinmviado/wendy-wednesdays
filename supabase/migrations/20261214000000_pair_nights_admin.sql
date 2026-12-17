-- Fixed Pairing Nights, Phase 2: admins add and remove teams. Idempotent. NOT applied
-- automatically; run it yourself in the Supabase SQL Editor (staging first), then run
-- supabase/tests/pair_nights_admin.sql.
--
-- APPLY ORDER: after 20261213000000_fixed_pair_nights.sql. Additive: two functions, nothing else
-- changes. Safe to apply before or after the app that uses them (the admin team list shows an
-- error on Add / Remove until this is applied; everything else works).
--
-- What it adds
--   * admin_register_pair_team(date, player1, player2): adds a team for any two active roster
--     players. Ignores the registration open time and cutoff. pair_teams.added_by = the admin,
--     created_by stays null (nobody registered it themselves).
--   * admin_withdraw_pair_team(team_id): removes a team, before or after the cutoff. Idempotent:
--     a team that is already gone returns withdrawn = false (and team_count = null, since its
--     night is unknown by then).
--
-- Nights themselves need no new function: admins insert and update event_nights directly
-- (RLS + is_admin(), from 20261213000000). There is still no delete: a night is turned back into
-- a regular one with format 'individual' and counts_for_leaderboard = true.
--
-- Design notes
--   * Same lock as the player-facing functions (pair_lock), then every check inside it, so an
--     admin add cannot race a player for the last spot, or put a player on two teams.
--   * Error codes are the 20261213000000 ones: PR003 full, PR004 player 1 already on a team,
--     PR005 the same player twice, PR006 a player missing or archived, PR008 not a Fixed Pairing
--     Night, PR010 player 2 already on a team. 42501 for non-admins.
--
-- ROLLBACK (run manually; teams already added stay):
--   drop function if exists public.admin_register_pair_team(date, uuid, uuid),
--     public.admin_withdraw_pair_team(uuid);

begin;

-- 0. Preconditions ---------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Apply 20261118000000_profiles_foundation.sql first (public.is_admin() is missing)';
  end if;
  if to_regclass('public.pair_teams') is null
     or to_regprocedure('public.pair_lock(date)') is null
     or to_regprocedure('public.pair_team_players(uuid)') is null
     or to_regprocedure('public.pair_check_partner(uuid, uuid)') is null then
    raise exception 'Apply 20261213000000_fixed_pair_nights.sql first';
  end if;
end $$;

-- 1. Add a team ----------------------------------------------------------------------------
-- Returns {team_id, session_date, players, team_count, capacity}, like register_pair_team.
create or replace function public.admin_register_pair_team(p_session_date date, p_player1_id uuid, p_player2_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  n     public.event_nights%rowtype;
  team  uuid;
  teams integer;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  if p_player1_id is null
     or not exists (select 1 from public.players p where p.id = p_player1_id and p.archived_at is null) then
    raise exception 'That player is not available' using errcode = 'PR006';
  end if;
  perform public.pair_check_partner(p_player1_id, p_player2_id);   -- PR005 / PR006

  perform public.pair_lock(p_session_date);
  select * into n from public.event_nights x where x.session_date = p_session_date and x.format = 'fixed_pairs';
  if not found then
    raise exception 'That is not a Fixed Pairing Night' using errcode = 'PR008';
  end if;
  if exists (select 1 from public.pair_team_members m where m.session_date = p_session_date and m.player_id = p_player1_id) then
    raise exception 'Player 1 is already on a team that night' using errcode = 'PR004';
  end if;
  if exists (select 1 from public.pair_team_members m where m.session_date = p_session_date and m.player_id = p_player2_id) then
    raise exception 'Player 2 is already on a team that night' using errcode = 'PR010';
  end if;
  select count(*) into teams from public.pair_teams t where t.session_date = p_session_date;
  if teams >= n.capacity then
    raise exception 'Every team spot is taken' using errcode = 'PR003';
  end if;

  begin
    insert into public.pair_teams (session_date, created_by, added_by, created_at)
    values (p_session_date, null, (select auth.uid()), clock_timestamp())
    returning id into team;
    insert into public.pair_team_members (team_id, session_date, player_id, slot)
    values (team, p_session_date, p_player1_id, 1), (team, p_session_date, p_player2_id, 2);
  exception when unique_violation then
    -- Cannot happen under the lock; kept so a regression gives the right message.
    if exists (select 1 from public.pair_team_members m where m.session_date = p_session_date and m.player_id = p_player1_id) then
      raise exception 'Player 1 is already on a team that night' using errcode = 'PR004';
    end if;
    raise exception 'Player 2 is already on a team that night' using errcode = 'PR010';
  end;

  return jsonb_build_object(
    'team_id', team, 'session_date', p_session_date, 'players', public.pair_team_players(team),
    'team_count', teams + 1, 'capacity', n.capacity);
end;
$$;

-- 2. Remove a team -------------------------------------------------------------------------
-- Returns {team_id, withdrawn, team_count}. Idempotent.
create or replace function public.admin_withdraw_pair_team(p_team_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  d    date;
  gone boolean;
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  select t.session_date into d from public.pair_teams t where t.id = p_team_id;
  if d is null then
    return jsonb_build_object('team_id', p_team_id, 'withdrawn', false, 'team_count', null);
  end if;

  perform public.pair_lock(d);
  delete from public.pair_teams t where t.id = p_team_id;   -- members go with it (on delete cascade)
  gone := found;

  return jsonb_build_object(
    'team_id', p_team_id, 'withdrawn', gone,
    'team_count', (select count(*) from public.pair_teams t where t.session_date = d));
end;
$$;

revoke all on function public.admin_register_pair_team(date, uuid, uuid), public.admin_withdraw_pair_team(uuid)
  from public, anon, authenticated;
grant execute on function public.admin_register_pair_team(date, uuid, uuid), public.admin_withdraw_pair_team(uuid)
  to authenticated;

commit;
