import { initialPlayers } from '@/data/leaderboardData'
import { PLAYERS_STORAGE_KEY } from '@/data/players'
import { zonedTimeToUtc } from '@/lib/datetime'
import type { PlayerScore } from '@/types/leaderboard'
import { PairError, type PairApi, type PairNight, type PairNightInput, type PairPlayer, type PairRoster, type PairTeamResult } from '@/types/pairs'
import { validateNightInput } from '@/utils/pairNightsForm'

// Demo mode (no Supabase): the same rules as the SQL functions, with teams kept in localStorage.
// The demo has no accounts, so every call names the acting player (`asPlayerId`).

export const PAIRS_DEMO_STORAGE_KEY = 'wendy_pair_teams_demo'
export const PAIR_NIGHTS_DEMO_STORAGE_KEY = 'wendy_pair_nights_demo'
const ZONE = 'America/Toronto'

interface Team {
  teamId: string
  sessionDate: string
  createdAt: string
  /** Registration order: two teams made in the same millisecond still keep theirs. */
  order: number
  members: { playerId: string; slot: 1 | 2 }[]
}

type Roster = () => Pick<PlayerScore, 'id' | 'name' | 'avatarUrl' | 'archivedAt'>[]

export interface DemoPairOptions {
  now?: () => Date
  players?: Roster
  /** Defaults to the holiday break: Dec 23 and Dec 30 2026, 12 teams, 8-10 PM Toronto. */
  nights?: Omit<PairNight, 'teamCount'>[]
  /** Keep teams (and nights an admin edited) in localStorage (default true). Tests turn it off. */
  persist?: boolean
}

/** A Fixed Pairing Night, 8-10 PM in Toronto, closing 24 hours before the start. */
export function demoPairNight(sessionDate: string, capacity = 12): Omit<PairNight, 'teamCount'> {
  const [y, m, d] = sessionDate.split('-').map(Number)
  const start = zonedTimeToUtc(y, m, d, 20, 0, ZONE)
  return {
    sessionDate,
    format: 'fixed_pairs',
    countsForLeaderboard: false,
    capacity,
    timezone: ZONE,
    eventStartAt: start,
    eventEndAt: zonedTimeToUtc(y, m, d, 22, 0, ZONE),
    registrationOpenAt: null,
    registrationCutoffAt: new Date(start.getTime() - 86_400_000),
  }
}

function demoRoster(): ReturnType<Roster> {
  try {
    const raw = localStorage.getItem(PLAYERS_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as PlayerScore[]
  } catch {
    // fall through to the seed roster
  }
  return initialPlayers
}

type StoredNight = Record<keyof PairNightInput, string | number | boolean | null>

function loadNights(): PairNightInput[] | null {
  try {
    const raw = localStorage.getItem(PAIR_NIGHTS_DEMO_STORAGE_KEY)
    if (!raw) return null
    return (JSON.parse(raw) as StoredNight[]).map((n) => ({
      sessionDate: String(n.sessionDate),
      format: n.format === 'individual' ? 'individual' : 'fixed_pairs',
      countsForLeaderboard: Boolean(n.countsForLeaderboard),
      capacity: Number(n.capacity),
      timezone: String(n.timezone),
      eventStartAt: new Date(String(n.eventStartAt)),
      eventEndAt: new Date(String(n.eventEndAt)),
      registrationOpenAt: n.registrationOpenAt ? new Date(String(n.registrationOpenAt)) : null,
      registrationCutoffAt: new Date(String(n.registrationCutoffAt)),
    }))
  } catch {
    return null
  }
}

export function createDemoPairApi(options: DemoPairOptions = {}): PairApi {
  const now = options.now ?? (() => new Date())
  const players = options.players ?? demoRoster
  const persist = options.persist ?? true
  let nights: PairNightInput[] = options.nights ??
    (persist ? loadNights() : null) ?? [demoPairNight('2026-12-23'), demoPairNight('2026-12-30')]
  let teams: Team[] = []
  if (persist) {
    try {
      teams = JSON.parse(localStorage.getItem(PAIRS_DEMO_STORAGE_KEY) ?? '[]') as Team[]
    } catch {
      teams = []
    }
  }
  let seq = teams.reduce((max, t) => Math.max(max, t.order + 1), 0)
  const save = () => {
    if (persist) localStorage.setItem(PAIRS_DEMO_STORAGE_KEY, JSON.stringify(teams))
  }
  const saveNights = () => {
    if (persist && !options.nights) localStorage.setItem(PAIR_NIGHTS_DEMO_STORAGE_KEY, JSON.stringify(nights))
  }

  const active = (id: string | null | undefined) => (id ? players().find((p) => p.id === id && !p.archivedAt) : undefined)
  const teamsOn = (date: string) => teams.filter((t) => t.sessionDate === date)
  const teamOf = (date: string, playerId: string) => teamsOn(date).find((t) => t.members.some((m) => m.playerId === playerId))
  const pairNight = (date: string) => {
    const n = nights.find((x) => x.sessionDate === date && x.format === 'fixed_pairs')
    if (!n) throw new PairError('NOT_PAIR_NIGHT')
    return n
  }

  const toPlayers = (t: Team): PairPlayer[] =>
    [...t.members]
      .sort((a, b) => a.slot - b.slot)
      .map((m) => {
        const p = players().find((x) => x.id === m.playerId)
        return { playerId: m.playerId, name: p?.name ?? 'Unknown player', avatarUrl: p?.avatarUrl ?? null, slot: m.slot }
      })

  /** Steps 1-3 of a write, as pair_night_for_write does it: player, night, window. */
  const forWrite = (date: string, asPlayerId: string | null | undefined) => {
    const me = active(asPlayerId)
    if (!me) throw new PairError('NO_PLAYER')
    const night = pairNight(date)
    const t = now().getTime()
    if (night.registrationOpenAt && t < night.registrationOpenAt.getTime()) throw new PairError('NOT_OPEN_YET')
    if (t >= night.registrationCutoffAt.getTime()) throw new PairError('CLOSED')
    return { me, night }
  }

  const checkPartner = (meId: string, partnerId: string) => {
    if (partnerId === meId) throw new PairError('SELF_PARTNER')
    if (!active(partnerId)) throw new PairError('PARTNER_UNAVAILABLE')
  }

  const addTeam = (sessionDate: string, player1Id: string, player2Id: string): Team => {
    const order = seq++
    const team: Team = {
      teamId: `demo-team-${Date.now().toString(36)}-${order}`,
      sessionDate,
      createdAt: now().toISOString(),
      order,
      members: [
        { playerId: player1Id, slot: 1 },
        { playerId: player2Id, slot: 2 },
      ],
    }
    teams = [...teams, team]
    save()
    return team
  }

  const result = (t: Team, capacity: number): PairTeamResult => ({
    teamId: t.teamId,
    sessionDate: t.sessionDate,
    players: toPlayers(t),
    teamCount: teamsOn(t.sessionDate).length,
    capacity,
  })

  return {
    async getNights() {
      const list = [...nights].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate)) // as get_pair_nights orders them
      return { nights: list.map((n) => ({ ...n, teamCount: teamsOn(n.sessionDate).length })), serverNow: now() }
    },

    async getRoster(sessionDate, asPlayerId): Promise<PairRoster> {
      const night = pairNight(sessionDate)
      const list = teamsOn(sessionDate).sort((a, b) => a.order - b.order)
      return {
        sessionDate,
        capacity: night.capacity,
        teamCount: list.length,
        serverNow: now(),
        myTeamId: asPlayerId ? (teamOf(sessionDate, asPlayerId)?.teamId ?? null) : null,
        teams: list.map((t) => ({ teamId: t.teamId, createdAt: t.createdAt, players: toPlayers(t) })),
      }
    },

    async register({ sessionDate, partnerId, asPlayerId }) {
      const { me, night } = forWrite(sessionDate, asPlayerId)
      checkPartner(me.id, partnerId)
      if (teamOf(sessionDate, me.id)) throw new PairError('ALREADY_ON_TEAM')
      if (teamOf(sessionDate, partnerId)) throw new PairError('PARTNER_ON_TEAM')
      if (teamsOn(sessionDate).length >= night.capacity) throw new PairError('FULL')
      return result(addTeam(sessionDate, me.id, partnerId), night.capacity)
    },

    async changePartner({ sessionDate, partnerId, asPlayerId }) {
      const { me, night } = forWrite(sessionDate, asPlayerId)
      checkPartner(me.id, partnerId)
      const mine = teamOf(sessionDate, me.id)
      if (!mine) throw new PairError('NO_TEAM')
      const other = mine.members.find((m) => m.playerId !== me.id)
      if (other?.playerId !== partnerId) {
        if (teamOf(sessionDate, partnerId)) throw new PairError('PARTNER_ON_TEAM')
        // In place: same team id and order, so the team keeps its place in the list.
        const updated: Team = { ...mine, members: mine.members.map((m) => (m.playerId === me.id ? m : { ...m, playerId: partnerId })) }
        teams = teams.map((t) => (t.teamId === mine.teamId ? updated : t))
        save()
        return result(updated, night.capacity)
      }
      return result(mine, night.capacity)
    },

    async withdraw({ sessionDate, asPlayerId }) {
      const { me } = forWrite(sessionDate, asPlayerId)
      const mine = teamOf(sessionDate, me.id)
      if (mine) {
        teams = teams.filter((t) => t.teamId !== mine.teamId)
        save()
      }
      return { teamId: mine?.teamId ?? null, withdrawn: Boolean(mine), teamCount: teamsOn(sessionDate).length }
    },

    async saveNight(input, { isNew }) {
      const problem = validateNightInput(input)
      if (problem) throw new PairError('INVALID', problem)
      const existing = nights.find((n) => n.sessionDate === input.sessionDate)
      if (isNew && existing) throw new PairError('NIGHT_EXISTS')
      if (!isNew && !existing) throw new PairError('FORBIDDEN') // as an UPDATE that matched no row
      const count = teamsOn(input.sessionDate).length
      if (count > 0 && (input.format !== 'fixed_pairs' || input.capacity < count)) throw new PairError('TEAMS_REGISTERED')
      nights = isNew ? [...nights, { ...input }] : nights.map((n) => (n.sessionDate === input.sessionDate ? { ...input } : n))
      saveNights()
    },

    async adminRegister({ sessionDate, player1Id, player2Id }) {
      if (!active(player1Id)) throw new PairError('PARTNER_UNAVAILABLE')
      checkPartner(player1Id, player2Id)
      const night = pairNight(sessionDate)
      if (teamOf(sessionDate, player1Id)) throw new PairError('ALREADY_ON_TEAM')
      if (teamOf(sessionDate, player2Id)) throw new PairError('PARTNER_ON_TEAM')
      if (teamsOn(sessionDate).length >= night.capacity) throw new PairError('FULL')
      return result(addTeam(sessionDate, player1Id, player2Id), night.capacity)
    },

    async adminWithdraw({ teamId }) {
      const team = teams.find((t) => t.teamId === teamId)
      if (!team) return { teamId, withdrawn: false, teamCount: null }
      teams = teams.filter((t) => t.teamId !== teamId)
      save()
      return { teamId, withdrawn: true, teamCount: teamsOn(team.sessionDate).length }
    },
  }
}
