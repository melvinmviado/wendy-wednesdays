-- Tests for 20261212000000_leaderboard_realtime.sql. Run in the Supabase SQL Editor after applying it.
-- Read-only, in one transaction that is rolled back. A failed check raises; "PASS ..." shows in Messages.

begin;

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise exception 'FAIL there is no supabase_realtime publication (not a Supabase database?)';
  end if;
  foreach t in array array['weekly_scores', 'players', 'player_roles', 'court_assignments', 'event_assignment_meta'] loop
    if not exists (select 1 from pg_publication_tables
                    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      raise exception 'FAIL public.% is not in supabase_realtime', t;
    end if;
  end loop;
  raise notice 'PASS the leaderboard and court board tables are published to Realtime';

  if exists (select 1 from pg_publication_tables
              where pubname = 'supabase_realtime' and schemaname = 'public'
                and tablename in ('rsvps', 'profiles', 'player_claim_requests')) then
    raise exception 'FAIL a private table (rsvps, profiles or player_claim_requests) is published';
  end if;
  raise notice 'PASS private tables stay out of Realtime';
end $$;

rollback;
