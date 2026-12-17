-- Tests for Fixed Pairing Nights. Run in the Supabase SQL Editor AFTER applying
-- 20261213000000_fixed_pair_nights.sql (and everything before it).
-- One transaction, ROLLED BACK at the end: no fixtures survive. Each check raises an exception on
-- failure; "PASS ..." notices show in the Messages tab. Personas are impersonated with
-- set local role + request.jwt.claims, like PostgREST does.
--
-- The tests make their own nights 10+ weeks out, so they never touch the seeded holiday nights or
-- real registrations. The RV013 checks use the next Wednesday and a temporary event_settings row
-- (rolled back), so they run whatever the day of the week.

begin;

-- Fixtures (SQL editor's privileged role) ----------------------------------------------
create temp table t_s as select 'pr-' || substr(gen_random_uuid()::text, 1, 8) as suffix;
create temp table t_u (name text primary key, id uuid not null default gen_random_uuid());
create temp table t_p (name text primary key, id uuid not null default gen_random_uuid());
create temp table t_r (k text primary key, v text);
-- d: a Wednesday 10+ weeks out. d2: the week after. soon: the next Wednesday strictly after today.
create temp table t_d as
  with x as (select (now() at time zone 'America/Toronto')::date as today)
  select x.today + 70 + ((3 - extract(dow from x.today + 70)::integer + 7) % 7) as d,
         x.today + 77 + ((3 - extract(dow from x.today + 77)::integer + 7) % 7) as d2,
         x.today + coalesce(nullif((3 - extract(dow from x.today)::integer + 7) % 7, 0), 7) as soon
    from x;
grant select on t_s, t_u, t_p, t_d to anon, authenticated;
grant all on t_r to anon, authenticated;

-- alice, bob, carol, dave, erin have claimed players. nobody has an account but no player.
insert into t_u (name) values ('alice'), ('bob'), ('carol'), ('dave'), ('erin'), ('nobody'), ('adm');
insert into t_p (name) values ('pa'), ('pb'), ('pc'), ('pd'), ('pe'), ('px'), ('py'), ('pz'), ('parch');

insert into auth.users (id, aud, role, email)
select id, 'authenticated', 'authenticated', name || '-' || (select suffix from t_s) || '@test.local' from t_u;
update public.profiles set role = 'admin' where id = (select id from t_u where name = 'adm');

insert into public.players (id, name) select id, 'T ' || name || ' ' || (select suffix from t_s) from t_p;
update public.players p set user_id = u.id
  from t_u u, t_p q
 where p.id = q.id and (q.name, u.name) in (('pa', 'alice'), ('pb', 'bob'), ('pc', 'carol'), ('pd', 'dave'), ('pe', 'erin'));
update public.players set archived_at = now() where id = (select id from t_p where name = 'parch');

-- d: open now, capacity 2. d2: closed already (cutoff passed). Start 8 PM Toronto, end 10 PM.
insert into public.event_nights (session_date, format, counts_for_leaderboard, capacity,
                                 event_start_at, event_end_at, registration_cutoff_at)
select d, 'fixed_pairs', false, 2,
       (d + time '20:00') at time zone 'America/Toronto',
       (d + time '22:00') at time zone 'America/Toronto',
       ((d + time '20:00') at time zone 'America/Toronto') - interval '24 hours'
  from t_d;
insert into public.event_nights (session_date, format, counts_for_leaderboard, capacity,
                                 event_start_at, event_end_at, registration_cutoff_at)
select d2, 'fixed_pairs', false, 12,
       (d2 + time '20:00') at time zone 'America/Toronto',
       (d2 + time '22:00') at time zone 'America/Toronto',
       now() - interval '1 minute'
  from t_d;

-- Helper: act as a user (null = anon) for the rest of the statement's transaction.
create or replace function pg_temp.act_as(p_name text) returns void language plpgsql as $$
begin
  if p_name is null then
    perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', (select id from t_u where name = p_name), 'role', 'authenticated')::text, true);
  end if;
end $$;
grant execute on function pg_temp.act_as(text) to anon, authenticated;

-- ---------------------------------------------------------------- schema rules (privileged)
do $$
declare d date := (select d from t_d);
begin
  if (select count(*) from public.event_nights where session_date in (date '2026-12-23', date '2026-12-30')
        and format = 'fixed_pairs' and not counts_for_leaderboard) <> 2 then
    raise exception 'FAIL holiday nights not seeded';
  end if;
  if (select registration_cutoff_at from public.event_nights where session_date = date '2026-12-23')
     <> timestamptz '2026-12-22 20:00 America/Toronto' then
    raise exception 'FAIL Dec 23 cutoff is not Tue 8 PM Toronto';
  end if;

  begin
    update public.event_nights set event_start_at = event_start_at + interval '1 day',
                                   event_end_at = event_end_at + interval '1 day' where session_date = d;
    raise exception 'FAIL start on another date accepted';
  exception when sqlstate '22023' then null; end;
  begin
    update public.event_nights set timezone = 'Mars/Olympus' where session_date = d;
    raise exception 'FAIL bad time zone accepted';
  exception when sqlstate '22023' then null; end;
  begin
    update public.event_nights set registration_cutoff_at = event_start_at + interval '1 minute' where session_date = d;
    raise exception 'FAIL cutoff after start accepted';
  exception when check_violation then null; end;
  begin
    insert into public.event_nights (session_date, capacity, event_start_at, event_end_at, registration_cutoff_at)
    values (d + 1, 5, ((d + 1) + time '20:00') at time zone 'America/Toronto',
            ((d + 1) + time '22:00') at time zone 'America/Toronto', ((d + 1) + time '19:00') at time zone 'America/Toronto');
    raise exception 'FAIL non-Wednesday accepted';
  exception when check_violation then null; end;

  -- a team must have two members at commit (checked here with SET CONSTRAINTS)
  begin
    insert into public.pair_teams (id, session_date) values ('00000000-0000-4000-8000-00000000aaaa', d);
    insert into public.pair_team_members (team_id, session_date, player_id, slot)
    values ('00000000-0000-4000-8000-00000000aaaa', d, (select id from t_p where name = 'px'), 1);
    set constraints all immediate;
    raise exception 'FAIL one-member team accepted';
  exception when sqlstate '23514' then null; end;
  set constraints all deferred;
  begin
    insert into public.pair_teams (id, session_date) values ('00000000-0000-4000-8000-00000000bbbb', d);
    set constraints all immediate;
    raise exception 'FAIL empty team accepted';
  exception when sqlstate '23514' then null; end;
  set constraints all deferred;
  raise notice 'PASS seed, night constraints, two members per team';
end $$;

-- ---------------------------------------------------------------- anon: read, never write
set local role anon;
select pg_temp.act_as(null);
do $$
declare d date := (select d from t_d); j jsonb;
begin
  if not exists (select 1 from public.get_pair_nights() n where n.session_date = d and n.team_count = 0) then
    raise exception 'FAIL anon cannot list nights';
  end if;
  j := public.get_pair_roster(d);
  if (j ->> 'capacity')::integer <> 2 or jsonb_array_length(j -> 'teams') <> 0 or j ->> 'my_team_id' is not null then
    raise exception 'FAIL anon roster %', j;
  end if;
  begin perform 1 from public.pair_teams; raise exception 'FAIL anon read pair_teams';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.pair_team_members; raise exception 'FAIL anon read pair_team_members';
  exception when insufficient_privilege then null; end;
  begin perform public.register_pair_team(d, (select id from t_p where name = 'px'));
    raise exception 'FAIL anon registered';
  exception when insufficient_privilege then null; end;
  begin perform public.get_pair_roster(d + 1);
    raise exception 'FAIL roster for a non-pair date';
  exception when sqlstate 'PR008' then null; end;
  raise notice 'PASS anon reads nights and roster, cannot read tables or register';
end $$;
reset role;

-- ---------------------------------------------------------------- register as a claimed user
set local role authenticated;
select pg_temp.act_as('alice');
do $$
declare d date := (select d from t_d); j jsonb;
  pa uuid := (select id from t_p where name = 'pa');
  px uuid := (select id from t_p where name = 'px');
begin
  j := public.register_pair_team(d, px);
  if (j ->> 'team_count')::integer <> 1 or (j ->> 'capacity')::integer <> 2
     or jsonb_array_length(j -> 'players') <> 2
     or (j -> 'players' -> 0 ->> 'player_id')::uuid <> pa or (j -> 'players' -> 1 ->> 'player_id')::uuid <> px then
    raise exception 'FAIL register result %', j;
  end if;
  insert into t_r values ('alice_team', j ->> 'team_id');

  j := public.get_pair_roster(d);
  if j ->> 'my_team_id' <> (select v from t_r where k = 'alice_team') then raise exception 'FAIL my_team_id %', j; end if;
  if (j -> 'teams' -> 0 -> 'players' -> 0) ? 'user_id' then raise exception 'FAIL roster exposes user ids'; end if;

  begin perform public.register_pair_team(d, (select id from t_p where name = 'py'));
    raise exception 'FAIL registered twice';
  exception when sqlstate 'PR004' then null; end;
  begin perform public.register_pair_team(d + 7 * 52, px);
    raise exception 'FAIL registered on a regular night';
  exception when sqlstate 'PR008' then null; end;
  raise notice 'PASS register, roster, PR004, PR008';
end $$;

select pg_temp.act_as('bob');
do $$
declare d date := (select d from t_d);
begin
  begin perform public.register_pair_team(d, (select id from t_p where name = 'pb'));
    raise exception 'FAIL partner = self';
  exception when sqlstate 'PR005' then null; end;
  begin perform public.register_pair_team(d, (select id from t_p where name = 'parch'));
    raise exception 'FAIL archived partner';
  exception when sqlstate 'PR006' then null; end;
  begin perform public.register_pair_team(d, gen_random_uuid());
    raise exception 'FAIL missing partner';
  exception when sqlstate 'PR006' then null; end;
  begin perform public.register_pair_team(d, (select id from t_p where name = 'px'));
    raise exception 'FAIL partner already on a team';
  exception when sqlstate 'PR010' then null; end;
  begin perform public.register_pair_team(d, (select id from t_p where name = 'pa'));
    raise exception 'FAIL partner (registrant) already on a team';
  exception when sqlstate 'PR010' then null; end;
  begin perform public.change_pair_partner(d, (select id from t_p where name = 'py'));
    raise exception 'FAIL change with no team';
  exception when sqlstate 'PR009' then null; end;
  if (public.withdraw_pair_team(d) ->> 'withdrawn')::boolean then raise exception 'FAIL withdraw with no team'; end if;
  begin perform public.register_pair_team((select d2 from t_d), (select id from t_p where name = 'py'));
    raise exception 'FAIL registered after the cutoff';
  exception when sqlstate 'PR001' then null; end;

  perform public.register_pair_team(d, (select id from t_p where name = 'py'));
  raise notice 'PASS PR005, PR006, PR010, PR009, PR001, idempotent withdraw';
end $$;

select pg_temp.act_as('carol');
do $$
declare d date := (select d from t_d);
begin
  begin perform public.register_pair_team(d, (select id from t_p where name = 'pz'));
    raise exception 'FAIL over capacity';
  exception when sqlstate 'PR003' then null; end;
  raise notice 'PASS PR003 full';
end $$;

select pg_temp.act_as('nobody');
do $$
begin
  begin perform public.register_pair_team((select d from t_d), (select id from t_p where name = 'pz'));
    raise exception 'FAIL no claimed player';
  exception when sqlstate 'PR007' then null; end;
  raise notice 'PASS PR007 no player';
end $$;
reset role;

-- PR002: not open yet
update public.event_nights set registration_open_at = now() + interval '1 hour' where session_date = (select d from t_d);
set local role authenticated;
select pg_temp.act_as('carol');
do $$ begin
  begin perform public.register_pair_team((select d from t_d), (select id from t_p where name = 'pz'));
    raise exception 'FAIL registered before the open time';
  exception when sqlstate 'PR002' then null; end;
  raise notice 'PASS PR002 not open yet';
end $$;
reset role;
update public.event_nights set registration_open_at = null where session_date = (select d from t_d);

-- ---------------------------------------------------------------- change and withdraw
set local role authenticated;
select pg_temp.act_as('alice');
do $$
declare d date := (select d from t_d); j jsonb; first_team text;
begin
  first_team := (public.get_pair_roster(d) -> 'teams' -> 0 ->> 'team_id');
  j := public.change_pair_partner(d, (select id from t_p where name = 'pz'));
  if j ->> 'team_id' <> (select v from t_r where k = 'alice_team') or first_team <> j ->> 'team_id' then
    raise exception 'FAIL change made a new team %', j;
  end if;
  if (j -> 'players' -> 1 ->> 'player_id')::uuid <> (select id from t_p where name = 'pz') then
    raise exception 'FAIL partner not changed %', j;
  end if;
  if (public.get_pair_roster(d) -> 'teams' -> 0 ->> 'team_id') <> first_team then
    raise exception 'FAIL team lost its place';
  end if;
  begin perform public.change_pair_partner(d, (select id from t_p where name = 'py'));
    raise exception 'FAIL changed to a partner on another team';
  exception when sqlstate 'PR010' then null; end;
  -- the same partner again is a no-op
  j := public.change_pair_partner(d, (select id from t_p where name = 'pz'));
  raise notice 'PASS change keeps the team and its place';
end $$;

-- the partner, once they claim an account, sees the team as theirs and can withdraw it
reset role;
update public.players set user_id = null where id = (select id from t_p where name = 'pe');
update public.players set user_id = (select id from t_u where name = 'erin') where id = (select id from t_p where name = 'pz');
set local role authenticated;
select pg_temp.act_as('erin');
do $$
declare d date := (select d from t_d); j jsonb;
begin
  if public.get_pair_roster(d) ->> 'my_team_id' <> (select v from t_r where k = 'alice_team') then
    raise exception 'FAIL partner does not see the team as theirs';
  end if;
  j := public.withdraw_pair_team(d);
  if not (j ->> 'withdrawn')::boolean or (j ->> 'team_count')::integer <> 1 then raise exception 'FAIL withdraw %', j; end if;
  j := public.withdraw_pair_team(d);
  if (j ->> 'withdrawn')::boolean then raise exception 'FAIL second withdraw'; end if;
  raise notice 'PASS partner withdraws, idempotent';
end $$;
reset role;

-- ---------------------------------------------------------------- capacity and admin edits (RLS)
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from t_u where name = 'bob'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare n integer;
begin
  update public.event_nights set capacity = 50 where session_date = (select d from t_d);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL non-admin edited a night'; end if;
  begin delete from public.event_nights where session_date = (select d from t_d);
    raise exception 'FAIL delete allowed';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS non-admin cannot edit nights';
end $$;
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', (select id from t_u where name = 'adm'), 'role', 'authenticated',
                    'app_metadata', json_build_object('role', 'admin'))::text, true);
set local role authenticated;
do $$
declare d date := (select d from t_d); n integer;
begin
  -- bob's team is still registered: 1 team, so capacity 1 (equal) is fine
  update public.event_nights set capacity = 1 where session_date = d;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL admin could not edit'; end if;
  if (select updated_by from public.event_nights where session_date = d) <> (select id from t_u where name = 'adm') then
    raise exception 'FAIL updated_by not stamped';
  end if;
  begin
    update public.event_nights set format = 'individual' where session_date = d;
    raise exception 'FAIL format changed with teams registered';
  exception when sqlstate 'PR011' then null; end;
  begin update public.event_nights set updated_by = null where session_date = d;
    raise exception 'FAIL updated_by writable';
  exception when insufficient_privilege then null; end;
  update public.event_nights set capacity = 2 where session_date = d;
  raise notice 'PASS admin edits, stamped, PR011 on format change';
end $$;
reset role;

set local role authenticated;
select pg_temp.act_as('carol');
do $$ begin perform public.register_pair_team((select d from t_d), (select id from t_p where name = 'px')); end $$;
reset role;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from t_u where name = 'adm'), 'role', 'authenticated',
                    'app_metadata', json_build_object('role', 'admin'))::text, true);
set local role authenticated;
do $$ begin
  begin update public.event_nights set capacity = 1 where session_date = (select d from t_d);
    raise exception 'FAIL capacity below teams accepted';
  exception when sqlstate 'PR011' then null; end;
  raise notice 'PASS PR011 capacity below teams';
end $$;
reset role;

-- ---------------------------------------------------------------- deleting a player removes the team
do $$
declare d date := (select d from t_d); before integer;
begin
  before := (select count(*) from public.pair_teams where session_date = d);
  delete from public.players where id = (select id from t_p where name = 'px');   -- carol's partner
  if (select count(*) from public.pair_teams where session_date = d) <> before - 1 then
    raise exception 'FAIL team kept after a member was deleted';
  end if;
  if exists (select 1 from public.pair_team_members where player_id = (select id from t_p where name = 'pc') and session_date = d) then
    raise exception 'FAIL half-team left behind';
  end if;
  set constraints all immediate;   -- and nothing deferred is left failing
  set constraints all deferred;
  raise notice 'PASS deleting a player removes their whole team';
end $$;

-- ---------------------------------------------------------------- RSVPs and the cron job
-- A Fixed Pairing Night on the next Wednesday, with an event_settings row whose cutoff is the start,
-- so set_rsvp is still open whatever today is.
delete from public.event_settings;
insert into public.event_settings (id, rsvp_cutoff_at, event_start_at, event_end_at)
select 1, (soon + time '20:00') at time zone 'America/Toronto',
          (soon + time '20:00') at time zone 'America/Toronto',
          (soon + time '22:00') at time zone 'America/Toronto' from t_d;
-- dave is 'in' from before the night became a pair night (the trigger is off for that one insert,
-- in case the next Wednesday is already a seeded holiday night)
alter table public.rsvps disable trigger trg_rsvps_block_pair_nights;
insert into public.rsvps (session_date, player_id, status)
select soon, (select id from t_p where name = 'pd'), 'in' from t_d;
alter table public.rsvps enable trigger trg_rsvps_block_pair_nights;
insert into public.event_nights (session_date, format, counts_for_leaderboard, capacity,
                                 event_start_at, event_end_at, registration_cutoff_at)
select soon, 'fixed_pairs', false, 12,
       (soon + time '20:00') at time zone 'America/Toronto',
       (soon + time '22:00') at time zone 'America/Toronto',
       (soon + time '20:00') at time zone 'America/Toronto'
  from t_d
on conflict (session_date) do update set format = 'fixed_pairs';

set local role anon;
select pg_temp.act_as(null);
do $$ begin
  begin perform public.set_rsvp((select id from t_p where name = 'py'), null, 'token-pr-00000000001', 'in', (select soon from t_d));
    raise exception 'FAIL anonymous RSVP on a pair night';
  exception when sqlstate 'RV013' then null; end;
  raise notice 'PASS RV013 from set_rsvp';
end $$;
reset role;

set local role authenticated;
select pg_temp.act_as('dave');
do $$ declare j jsonb;
begin
  j := public.set_rsvp(null, null, null, 'out', (select soon from t_d));   -- cancelling still works
  if j ->> 'status' <> 'out' then raise exception 'FAIL cancel on a pair night %', j; end if;
  begin perform public.set_rsvp(null, null, null, 'in', (select soon from t_d));
    raise exception 'FAIL rejoin on a pair night';
  exception when sqlstate 'RV013' then null; end;
  raise notice 'PASS out allowed, back in refused';
end $$;
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', (select id from t_u where name = 'adm'), 'role', 'authenticated',
                    'app_metadata', json_build_object('role', 'admin'))::text, true);
set local role authenticated;
do $$ begin
  begin perform public.admin_add_rsvp((select id from t_p where name = 'py'), (select soon from t_d));
    raise exception 'FAIL admin RSVP add on a pair night';
  exception when sqlstate 'RV013' then null; end;
  raise notice 'PASS RV013 from admin_add_rsvp';
end $$;
reset role;

-- An 'in' row kept from before can still be updated (set_rsvp's IP cleanup does this).
do $$
declare d date := (select soon from t_d);
begin
  insert into public.rsvps (session_date, player_id, status) values (d, (select id from t_p where name = 'pe'), 'out');
  update public.rsvps set status = 'in' where session_date = d and player_id = (select id from t_p where name = 'pe');
  raise exception 'FAIL direct out -> in allowed';
exception when sqlstate 'RV013' then
  raise notice 'PASS out -> in refused by the trigger';
end $$;
do $$
declare d date := (select d from t_d);
begin
  -- a regular night far out: the trigger lets it through (bypassing set_rsvp's date window)
  insert into public.rsvps (session_date, player_id, status) values (d + 7 * 52, (select id from t_p where name = 'pe'), 'in');
  -- an existing 'in' row on a pair night can be touched without changing status
  alter table public.rsvps disable trigger trg_rsvps_block_pair_nights;
  insert into public.rsvps (session_date, player_id, status) values ((select soon from t_d), (select id from t_p where name = 'pe'), 'in');
  alter table public.rsvps enable trigger trg_rsvps_block_pair_nights;
  update public.rsvps set client_ip_hash = null
   where session_date = (select soon from t_d) and player_id = (select id from t_p where name = 'pe');
  raise notice 'PASS regular nights untouched, kept rows updatable';
end $$;

-- cron: a pair night is never due, even with an 'in' RSVP after its cutoff and a court range
do $$
declare d date := (select soon from t_d);
begin
  insert into public.event_court_settings (session_date, top_court_number, bottom_court_number)
  values (d, 4, 1) on conflict (session_date) do nothing;
  if d = any (array(select public.court_assignment_due_sessions(public.rsvp_cutoff_at(d) + interval '1 minute'))) then
    raise exception 'FAIL cron would generate a board for a pair night';
  end if;
  raise notice 'PASS cron skips pair nights';
end $$;

rollback;
