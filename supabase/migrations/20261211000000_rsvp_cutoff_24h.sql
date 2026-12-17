-- RSVP cutoff: 24 hours before the 8:00 PM start (Tuesday 8:00 PM Toronto), not Wednesday 6:00 PM.
-- Idempotent. NOT applied automatically; run it yourself in the Supabase SQL Editor (staging first),
-- then run supabase/tests/rsvps.sql, event_settings.sql, court_assignment_lock_time.sql and
-- court_assignment_generation.sql.
--
-- APPLY ORDER: after 20261127000000_event_settings.sql (this replaces its rsvp_cutoff_at()). Any
-- time after 20261210000000_court_numbers_list.sql is fine.
--
-- What changes
--   Only the built-in fallback of public.rsvp_cutoff_at(date), used when event_settings does not
--   describe that run: (session + 20:00 Toronto) - 24 hours. Clocks never change between Tuesday and
--   Wednesday evening, so that is always Tuesday 8:00 PM on the wall clock as well.
--   Everything that reads the cutoff follows: set_rsvp (RV001), get_rsvp_state (the RSVP bar), the
--   court generator (CA011) and court_assignment_due_sessions (the cron job, which now generates on
--   Tuesday night).
--   Keep in step with CUTOFF_HOURS_BEFORE_START in src/utils/rsvpSchedule.ts.
--
-- What does NOT change
--   * A saved event_settings row still wins for its run. If the row describes an upcoming run with
--     an older cutoff, re-save it in Admin > Event setup ("Cutoff 24h before start").
--   * Admins can still change the list after the cutoff.
--
-- Deploy: apply this and ship the app together, outside Tuesday 8:00 PM - Wednesday 6:00 PM. In that
-- window an old app would show RSVPs as open while the database refuses them (or the reverse).
--
-- ROLLBACK (run manually): re-run section 4's rsvp_cutoff_at() from 20261127000000_event_settings.sql.

begin;

do $$
begin
  if to_regclass('public.event_settings') is null then
    raise exception 'Apply 20261127000000_event_settings.sql first';
  end if;
end $$;

create or replace function public.rsvp_cutoff_at(p_session date) returns timestamptz
language sql stable set search_path = '' as $$
  select coalesce(
    (select s.rsvp_cutoff_at from public.event_settings s
      where (s.event_start_at at time zone s.timezone)::date = p_session),
    ((p_session + time '20:00') at time zone 'America/Toronto') - interval '24 hours')
$$;

revoke all on function public.rsvp_cutoff_at(date) from public, anon, authenticated;

commit;
