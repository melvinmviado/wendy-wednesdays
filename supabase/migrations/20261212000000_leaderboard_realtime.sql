-- Leaderboard Realtime: add weekly_scores, players and player_roles to the supabase_realtime
-- publication. Idempotent. NOT applied automatically; run it yourself in the Supabase SQL Editor
-- (staging first), then run supabase/tests/leaderboard_realtime.sql.
--
-- APPLY ORDER: after 20261129000000_player_roles.sql (player_roles must exist).
--
-- Why
--   The leaderboard subscribes to these three tables (subscribeStandingsChanges in
--   src/data/players.ts) and reloads when a week is saved or a player changes. No migration ever
--   published them, so those events never arrived and the page only updated on reload.
--
-- What anon receives
--   Realtime applies RLS, and all three tables are public-read, so every visitor gets the events.
--   A payload carries the row's columns, which anon can already read through the API
--   (players.user_id, player_roles.assigned_by included). Nothing new is exposed.
--   A DELETE carries only the primary key; the app reloads on any event, so that is enough.
--
-- ROLLBACK (run manually):
--   alter publication supabase_realtime drop table public.weekly_scores, public.players, public.player_roles;

begin;

do $$
begin
  if to_regclass('public.player_roles') is null then
    raise exception 'Apply 20261129000000_player_roles.sql first';
  end if;
end $$;

-- Skipped with a notice where the publication does not exist (plain Postgres, not Supabase).
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'No supabase_realtime publication: Realtime not enabled for the leaderboard';
    return;
  end if;
  foreach t in array array['weekly_scores', 'players', 'player_roles'] loop
    if not exists (select 1 from pg_publication_tables
                    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
