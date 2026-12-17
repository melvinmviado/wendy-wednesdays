-- Tests for the admin team functions of Fixed Pairing Nights. Run in the Supabase SQL Editor AFTER
-- applying 20261214000000_pair_nights_admin.sql (and everything before it).
-- One transaction, ROLLED BACK at the end: no fixtures survive. Each check raises an exception on
-- failure; "PASS ..." notices show in the Messages tab. Personas are impersonated with
-- set local role + request.jwt.claims, like PostgREST does.
--
-- The nights are 10+ weeks out, so the seeded holiday nights and real teams are never touched.

begin;

-- Fixtures (SQL editor's privileged role) ----------------------------------------------
create temp table t_s as select 'pa-' || substr(gen_random_uuid()::text, 1, 8) as suffix;
create temp table t_u (name text primary key, id uuid not null default gen_random_uuid());
create temp table t_p (name text primary key, id uuid not null default gen_random_uuid());
create temp table t_r (k text primary key, v text);
-- d: a Wednesday 10+ weeks out (open, 2 teams). d2: the week after (closed already).
create temp table t_d as
  with x as (select (now() at time zone 'America/Toronto')::date as today)
  select x.today + 70 + ((3 - extract(dow from x.today + 70)::integer + 7) % 7) as d,
         x.today + 77 + ((3 - extract(dow from x.today + 77)::integer + 7) % 7) as d2
    from x;
grant select on t_s, t_u, t_p, t_d to anon, authenticated;
grant all on t_r to anon, authenticated;

-- alice has a claimed player (pa). bob is signed in, not an admin. adm is an admin.
insert into t_u (name) values ('alice'), ('bob'), ('adm');
insert into t_p (name) values ('pa'), ('pb'), ('pc'), ('px'), ('py'), ('pz'), ('parch');

insert into auth.users (id, aud, role, email)
select id, 'authenticated', 'authenticated', name || '-' || (select suffix from t_s) || '@test.local' from t_u;
update public.profiles set role = 'admin' where id = (select id from t_u where name = 'adm');

insert into public.players (id, name) select id, 'T ' || name || ' ' || (select suffix from t_s) from t_p;
update public.players set user_id = (select id from t_u where name = 'alice') where id = (select id from t_p where name = 'pa');
update public.players set archived_at = now() where id = (select id from t_p where name = 'parch');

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

create or replace function pg_temp.act_as(p_name text) returns void language plpgsql as $$
begin
  if p_name is null then
    perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  elsif p_name = 'adm' then
    perform set_config('request.jwt.claims',
      json_build_object('sub', (select id from t_u where name = p_name), 'role', 'authenticated',
                        'app_metadata', json_build_object('role', 'admin'))::text, true);
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', (select id from t_u where name = p_name), 'role', 'authenticated')::text, true);
  end if;
end $$;
grant execute on function pg_temp.act_as(text) to anon, authenticated;

-- ---------------------------------------------------------------- not for anon or non-admins
set local role anon;
select pg_temp.act_as(null);
do $$ begin
  begin perform public.admin_register_pair_team((select d from t_d), (select id from t_p where name = 'px'), (select id from t_p where name = 'py'));
    raise exception 'FAIL anon added a team';
  exception when insufficient_privilege then null; end;
  begin perform public.admin_withdraw_pair_team(gen_random_uuid());
    raise exception 'FAIL anon removed a team';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS anon cannot call the admin functions';
end $$;
reset role;

set local role authenticated;
select pg_temp.act_as('bob');
do $$ begin
  begin perform public.admin_register_pair_team((select d from t_d), (select id from t_p where name = 'px'), (select id from t_p where name = 'py'));
    raise exception 'FAIL non-admin added a team';
  exception when insufficient_privilege then null; end;
  begin perform public.admin_withdraw_pair_team(gen_random_uuid());
    raise exception 'FAIL non-admin removed a team';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS non-admins get 42501';
end $$;
reset role;

-- ---------------------------------------------------------------- admin adds teams
set local role authenticated;
select pg_temp.act_as('adm');
do $$
declare d date := (select d from t_d); j jsonb;
  pa uuid := (select id from t_p where name = 'pa');
  px uuid := (select id from t_p where name = 'px');
begin
  j := public.admin_register_pair_team(d, pa, px);
  if (j ->> 'team_count')::integer <> 1 or (j ->> 'capacity')::integer <> 2
     or (j -> 'players' -> 0 ->> 'player_id')::uuid <> pa or (j -> 'players' -> 1 ->> 'player_id')::uuid <> px then
    raise exception 'FAIL admin register result %', j;
  end if;
  insert into t_r values ('team1', j ->> 'team_id');

  begin perform public.admin_register_pair_team(d, (select id from t_p where name = 'py'), (select id from t_p where name = 'py'));
    raise exception 'FAIL same player twice';
  exception when sqlstate 'PR005' then null; end;
  begin perform public.admin_register_pair_team(d, (select id from t_p where name = 'parch'), (select id from t_p where name = 'py'));
    raise exception 'FAIL archived player 1';
  exception when sqlstate 'PR006' then null; end;
  begin perform public.admin_register_pair_team(d, (select id from t_p where name = 'py'), (select id from t_p where name = 'parch'));
    raise exception 'FAIL archived player 2';
  exception when sqlstate 'PR006' then null; end;
  begin perform public.admin_register_pair_team(d, gen_random_uuid(), (select id from t_p where name = 'py'));
    raise exception 'FAIL missing player 1';
  exception when sqlstate 'PR006' then null; end;
  begin perform public.admin_register_pair_team(d, px, (select id from t_p where name = 'py'));
    raise exception 'FAIL player 1 on two teams';
  exception when sqlstate 'PR004' then null; end;
  begin perform public.admin_register_pair_team(d, (select id from t_p where name = 'py'), pa);
    raise exception 'FAIL player 2 on two teams';
  exception when sqlstate 'PR010' then null; end;
  begin perform public.admin_register_pair_team(d + 7 * 52, (select id from t_p where name = 'py'), (select id from t_p where name = 'pz'));
    raise exception 'FAIL team on a regular night';
  exception when sqlstate 'PR008' then null; end;

  perform public.admin_register_pair_team(d, (select id from t_p where name = 'py'), (select id from t_p where name = 'pz'));
  begin perform public.admin_register_pair_team(d, (select id from t_p where name = 'pb'), (select id from t_p where name = 'pc'));
    raise exception 'FAIL admin went over capacity';
  exception when sqlstate 'PR003' then null; end;
  raise notice 'PASS admin adds a team; PR003, PR004, PR005, PR006, PR008, PR010';
end $$;
reset role;

-- added_by is the admin; created_by is empty (privileged read of the sealed table)
do $$ begin
  if not exists (select 1 from public.pair_teams t
                  where t.id = (select v from t_r where k = 'team1')::uuid
                    and t.added_by = (select id from t_u where name = 'adm') and t.created_by is null) then
    raise exception 'FAIL added_by / created_by not set as expected';
  end if;
  raise notice 'PASS added_by stamped';
end $$;

-- ---------------------------------------------------------------- the window does not apply to admins
update public.event_nights set registration_open_at = now() + interval '1 hour' where session_date = (select d2 from t_d);
-- d2's cutoff has passed, and (now) it is not open yet either: admins still add and remove.
set local role authenticated;
select pg_temp.act_as('adm');
do $$
declare d2 date := (select d2 from t_d); j jsonb;
begin
  j := public.admin_register_pair_team(d2, (select id from t_p where name = 'pb'), (select id from t_p where name = 'pc'));
  insert into t_r values ('closed_team', j ->> 'team_id');
  j := public.admin_withdraw_pair_team((select v from t_r where k = 'closed_team')::uuid);
  if not (j ->> 'withdrawn')::boolean or (j ->> 'team_count')::integer <> 0 then
    raise exception 'FAIL admin withdraw after the cutoff %', j;
  end if;
  j := public.admin_withdraw_pair_team((select v from t_r where k = 'closed_team')::uuid);
  if (j ->> 'withdrawn')::boolean or j ->> 'team_count' is not null then
    raise exception 'FAIL second admin withdraw %', j;
  end if;
  raise notice 'PASS admins ignore the open time and cutoff; withdraw is idempotent';
end $$;
reset role;

-- ---------------------------------------------------------------- a team an admin added is the player's own
set local role authenticated;
select pg_temp.act_as('alice');
do $$
declare d date := (select d from t_d); j jsonb;
begin
  if public.get_pair_roster(d) ->> 'my_team_id' <> (select v from t_r where k = 'team1') then
    raise exception 'FAIL alice does not see the admin-made team as hers';
  end if;
  j := public.withdraw_pair_team(d);
  if not (j ->> 'withdrawn')::boolean or (j ->> 'team_count')::integer <> 1 then
    raise exception 'FAIL alice could not withdraw the admin-made team %', j;
  end if;
  raise notice 'PASS players manage a team an admin added for them';
end $$;
reset role;

-- an admin can't turn a night with teams back into a regular one (PR011 counts admin-added teams)
set local role authenticated;
select pg_temp.act_as('adm');
do $$ begin
  begin update public.event_nights set format = 'individual' where session_date = (select d from t_d);
    raise exception 'FAIL format changed with an admin-added team registered';
  exception when sqlstate 'PR011' then null; end;
  raise notice 'PASS PR011 sees admin-added teams';
end $$;
reset role;

rollback;
