// Fixed Pairing Nights: nights where players register as a fixed team of two instead of RSVPing
// alone (supabase/migrations/20261213000000_fixed_pair_nights.sql).

export type NightFormat = 'individual' | 'fixed_pairs'

/** A row of get_pair_nights, with timestamps parsed. */
export interface PairNight {
  sessionDate: string // YYYY-MM-DD, local to `timezone`
  format: NightFormat
  countsForLeaderboard: boolean
  /** Teams on a fixed_pairs night, players on an individual one. */
  capacity: number
  timezone: string
  eventStartAt: Date
  eventEndAt: Date
  /** Null = registration is open already. */
  registrationOpenAt: Date | null
  registrationCutoffAt: Date
  teamCount: number
}

export interface PairNightsSnapshot {
  nights: PairNight[]
  serverNow: Date
}

export interface PairPlayer {
  playerId: string
  name: string
  avatarUrl: string | null
  /** 1 = the player who registered the team. */
  slot: 1 | 2
}

export interface PairTeam {
  teamId: string
  createdAt: string
  players: PairPlayer[]
}

/** What get_pair_roster returns: names and photos only. */
export interface PairRoster {
  sessionDate: string
  capacity: number
  teamCount: number
  serverNow: Date
  /** The team holding the caller's claimed player (either member), else null. */
  myTeamId: string | null
  teams: PairTeam[]
}

export interface PairTeamResult {
  teamId: string
  sessionDate: string
  players: PairPlayer[]
  teamCount: number
  capacity: number
}

export interface PairWithdrawResult {
  teamId: string | null
  /** False when there was no team to withdraw (the call is idempotent). */
  withdrawn: boolean
  teamCount: number
}

/** What an admin saves for a night (event_nights). Instants are real instants, not wall-clock text. */
export type PairNightInput = Omit<PairNight, 'teamCount'>

/** admin_withdraw_pair_team: teamCount is null when the team was already gone (its night is unknown). */
export interface PairAdminWithdrawResult {
  teamId: string
  withdrawn: boolean
  teamCount: number | null
}

/** A roster player as the form knows it, for showing a change before the server answers. */
export interface PairPlayerRef {
  id: string
  name: string
  avatarUrl?: string | null
}

export type PairErrorCode =
  | 'CLOSED'
  | 'NOT_OPEN_YET'
  | 'FULL'
  | 'ALREADY_ON_TEAM'
  | 'PARTNER_ON_TEAM'
  | 'SELF_PARTNER'
  | 'PARTNER_UNAVAILABLE'
  | 'NO_PLAYER'
  | 'NOT_PAIR_NIGHT'
  | 'NO_TEAM'
  | 'FORBIDDEN'
  | 'BUSY'
  | 'TEAMS_REGISTERED' // capacity below the teams, or format changed while teams exist
  | 'NIGHT_EXISTS'
  | 'INVALID'
  | 'UNAVAILABLE' // the migration is not applied
  | 'NETWORK'
  | 'UNKNOWN'

const MESSAGES: Record<PairErrorCode, string> = {
  CLOSED: 'Registration is closed for this night.',
  NOT_OPEN_YET: "Registration hasn't opened yet.",
  FULL: 'That was the last spot. Someone just took it.',
  ALREADY_ON_TEAM: "You're already on a team that night.",
  PARTNER_ON_TEAM: 'Your partner is already on a team that night. Pick someone else.',
  SELF_PARTNER: "You can't be your own partner.",
  PARTNER_UNAVAILABLE: "That partner isn't available. Pick someone else.",
  NO_PLAYER: 'Claim your player on the leaderboard before registering a team.',
  NOT_PAIR_NIGHT: "That night isn't a Fixed Pairing Night.",
  NO_TEAM: "You don't have a team that night.",
  FORBIDDEN: "You can't make that change.",
  BUSY: 'Hang on, your last change is still saving.',
  TEAMS_REGISTERED: 'Teams are registered for that night. Remove some before lowering the capacity or changing the format.',
  NIGHT_EXISTS: 'That Wednesday already has a night. Edit it instead.',
  INVALID: "Those night settings aren't allowed.",
  UNAVAILABLE: "Team registration isn't set up yet.",
  NETWORK: "Can't reach the server. Check your connection and try again.",
  UNKNOWN: 'Something went wrong. Please try again.',
}

/** A failure with a stable code to branch on and a friendly message that is safe to show. */
export class PairError extends Error {
  readonly code: PairErrorCode

  constructor(code: PairErrorCode, message?: string) {
    super(message ?? MESSAGES[code])
    this.name = 'PairError'
    this.code = code
  }
}

export type PairResult<T> = { ok: true; data: T } | { ok: false; error: PairError }

/**
 * The two implementations (Supabase and demo) share this. They throw PairError; the hooks turn
 * that into PairResult. `asPlayerId` is for the demo only, which has no accounts: the Supabase
 * version ignores it and the server uses the caller's claimed player.
 */
export interface PairApi {
  getNights(): Promise<PairNightsSnapshot>
  getRoster(sessionDate: string, asPlayerId?: string | null): Promise<PairRoster>
  register(args: { sessionDate: string; partnerId: string; asPlayerId?: string | null }): Promise<PairTeamResult>
  changePartner(args: { sessionDate: string; partnerId: string; asPlayerId?: string | null }): Promise<PairTeamResult>
  withdraw(args: { sessionDate: string; asPlayerId?: string | null }): Promise<PairWithdrawResult>

  // Admins only (the database checks is_admin(); the demo lets anyone, like the rest of the demo).
  /** Creates a night (`isNew`) or updates the one on `input.sessionDate`. */
  saveNight(input: PairNightInput, options: { isNew: boolean }): Promise<void>
  /** Adds a team for any two active players, open or closed. */
  adminRegister(args: { sessionDate: string; player1Id: string; player2Id: string }): Promise<PairTeamResult>
  /** Removes a team, open or closed. Idempotent. */
  adminWithdraw(args: { teamId: string }): Promise<PairAdminWithdrawResult>
}
