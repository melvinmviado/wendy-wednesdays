import { supabase } from '@/lib/supabase'
import { PairError, type PairApi, type PairNight, type PairPlayer, type PairRoster, type PairTeamResult } from '@/types/pairs'
import { toNightSaveError, toPairError } from '@/utils/pairErrors'
import { validateNightInput } from '@/utils/pairNightsForm'

// Supabase side of the pairing API: thin wrappers over the RPCs in
// 20261213000000_fixed_pair_nights.sql and 20261214000000_pair_nights_admin.sql. The team tables
// are sealed, so these are the only way in. Nights are written to event_nights directly (RLS:
// admins only).

interface NightRow {
  session_date: string
  format: PairNight['format']
  counts_for_leaderboard: boolean
  capacity: number
  timezone: string
  event_start_at: string
  event_end_at: string
  registration_open_at: string | null
  registration_cutoff_at: string
  team_count: number
  server_now: string
}

interface PlayerRow {
  player_id: string
  name: string
  avatar_url: string | null
  slot: number
}

interface RosterRow {
  session_date: string
  capacity: number
  team_count: number
  server_now: string
  my_team_id: string | null
  teams: { team_id: string; created_at: string; players: PlayerRow[] | null }[] | null
}

interface TeamResultRow {
  team_id: string
  session_date: string
  players: PlayerRow[] | null
  team_count: number
  capacity: number
}

interface WithdrawRow {
  team_id: string | null
  withdrawn: boolean
  team_count: number | null
}

export const mapNight = (r: NightRow): PairNight => ({
  sessionDate: r.session_date,
  format: r.format,
  countsForLeaderboard: r.counts_for_leaderboard,
  capacity: r.capacity,
  timezone: r.timezone,
  eventStartAt: new Date(r.event_start_at),
  eventEndAt: new Date(r.event_end_at),
  registrationOpenAt: r.registration_open_at ? new Date(r.registration_open_at) : null,
  registrationCutoffAt: new Date(r.registration_cutoff_at),
  teamCount: r.team_count,
})

const mapPlayers = (rows: PlayerRow[] | null): PairPlayer[] =>
  (rows ?? []).map((p) => ({ playerId: p.player_id, name: p.name, avatarUrl: p.avatar_url, slot: p.slot === 2 ? 2 : 1 }))

export const mapRoster = (r: RosterRow): PairRoster => ({
  sessionDate: r.session_date,
  capacity: r.capacity,
  teamCount: r.team_count,
  serverNow: new Date(r.server_now),
  myTeamId: r.my_team_id,
  teams: (r.teams ?? []).map((t) => ({ teamId: t.team_id, createdAt: t.created_at, players: mapPlayers(t.players) })),
})

const mapTeamResult = (r: TeamResultRow | null): PairTeamResult => {
  if (!r) throw new PairError('UNKNOWN')
  return { teamId: r.team_id, sessionDate: r.session_date, players: mapPlayers(r.players), teamCount: r.team_count, capacity: r.capacity }
}

/** Runs an RPC and folds returned and thrown failures into one PairError. */
async function call<T>(run: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<T | null> {
  try {
    const { data, error } = await run()
    if (error) throw toPairError(error)
    return data
  } catch (e) {
    throw toPairError(e)
  }
}

export const supabasePairApi: PairApi = {
  async getNights() {
    const rows = (await call<NightRow[]>(() => supabase.rpc('get_pair_nights'))) ?? []
    // Every row carries the same server clock; with no rows, the device clock is all we have.
    const serverNow = rows[0] ? new Date(rows[0].server_now) : new Date()
    return { nights: rows.map(mapNight), serverNow }
  },

  async getRoster(sessionDate) {
    const row = await call<RosterRow>(() => supabase.rpc('get_pair_roster', { p_session_date: sessionDate }))
    if (!row) throw new PairError('UNKNOWN')
    return mapRoster(row)
  },

  async register({ sessionDate, partnerId }) {
    return mapTeamResult(
      await call<TeamResultRow>(() => supabase.rpc('register_pair_team', { p_session_date: sessionDate, p_partner_id: partnerId })),
    )
  },

  async changePartner({ sessionDate, partnerId }) {
    return mapTeamResult(
      await call<TeamResultRow>(() => supabase.rpc('change_pair_partner', { p_session_date: sessionDate, p_partner_id: partnerId })),
    )
  },

  async withdraw({ sessionDate }) {
    const r = await call<WithdrawRow>(() => supabase.rpc('withdraw_pair_team', { p_session_date: sessionDate }))
    if (!r) throw new PairError('UNKNOWN')
    return { teamId: r.team_id, withdrawn: r.withdrawn, teamCount: r.team_count ?? 0 }
  },

  async saveNight(input, { isNew }) {
    const problem = validateNightInput(input)
    if (problem) throw new PairError('INVALID', problem)
    const row = {
      format: input.format,
      counts_for_leaderboard: input.countsForLeaderboard,
      capacity: input.capacity,
      timezone: input.timezone,
      event_start_at: input.eventStartAt.toISOString(),
      event_end_at: input.eventEndAt.toISOString(),
      registration_open_at: input.registrationOpenAt?.toISOString() ?? null,
      registration_cutoff_at: input.registrationCutoffAt.toISOString(),
    }
    try {
      const { data, error } = isNew
        ? await supabase.from('event_nights').insert({ session_date: input.sessionDate, ...row }).select('session_date').maybeSingle()
        : await supabase.from('event_nights').update(row).eq('session_date', input.sessionDate).select('session_date').maybeSingle()
      if (error) throw error
      // RLS hides the row from a non-admin's UPDATE instead of raising, so nothing back = not allowed.
      if (!data) throw new PairError('FORBIDDEN')
    } catch (e) {
      throw toNightSaveError(e)
    }
  },

  async adminRegister({ sessionDate, player1Id, player2Id }) {
    return mapTeamResult(
      await call<TeamResultRow>(() =>
        supabase.rpc('admin_register_pair_team', { p_session_date: sessionDate, p_player1_id: player1Id, p_player2_id: player2Id }),
      ),
    )
  },

  async adminWithdraw({ teamId }) {
    const r = await call<WithdrawRow & { team_id: string }>(() => supabase.rpc('admin_withdraw_pair_team', { p_team_id: teamId }))
    if (!r) throw new PairError('UNKNOWN')
    return { teamId: r.team_id, withdrawn: r.withdrawn, teamCount: r.team_count }
  },
}
