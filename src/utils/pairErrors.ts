import { PairError, type PairErrorCode } from '@/types/pairs'

interface ErrorLike {
  code?: unknown
  message?: unknown
}

const NETWORK_TEXT = /failed to fetch|networkerror|network request failed|load failed/i

/**
 * Turns anything a Supabase call can throw or return into a PairError. The PR0xx SQLSTATEs are
 * raised by the functions in 20261213000000_fixed_pair_nights.sql.
 */
export function toPairError(e: unknown): PairError {
  if (e instanceof PairError) return e
  const o: ErrorLike = typeof e === 'object' && e !== null ? (e as ErrorLike) : {}
  const code = typeof o.code === 'string' ? o.code : ''
  const message = typeof o.message === 'string' ? o.message : ''

  switch (code) {
    case 'PR001':
      return new PairError('CLOSED')
    case 'PR002':
      return new PairError('NOT_OPEN_YET')
    case 'PR003':
      return new PairError('FULL')
    case 'PR004':
      return new PairError('ALREADY_ON_TEAM')
    case 'PR005':
      return new PairError('SELF_PARTNER')
    case 'PR006':
      return new PairError('PARTNER_UNAVAILABLE')
    case 'PR007':
      return new PairError('NO_PLAYER')
    case 'PR008':
      return new PairError('NOT_PAIR_NIGHT')
    case 'PR009':
      return new PairError('NO_TEAM')
    case 'PR010':
      return new PairError('PARTNER_ON_TEAM')
    case 'PR011':
      return new PairError('TEAMS_REGISTERED')
    case '23505': // the one-team-per-night constraint, if it ever got past the checks
      return new PairError('PARTNER_ON_TEAM')
    case '42501':
      return new PairError('FORBIDDEN')
    case 'PGRST202': // function not found: the migration has not been applied
    case '42883':
    case '42P01':
      return new PairError('UNAVAILABLE')
  }
  if (e instanceof TypeError || NETWORK_TEXT.test(message)) return new PairError('NETWORK')
  return new PairError('UNKNOWN')
}

/**
 * For saving a night (event_nights insert / update). A unique violation there is the date being
 * taken, not a player on two teams, and the table's checks are bad input. 22023 carries a message
 * the trigger wrote for people (wrong date or time zone).
 */
export function toNightSaveError(e: unknown): PairError {
  const o: ErrorLike = typeof e === 'object' && e !== null ? (e as ErrorLike) : {}
  const message = typeof o.message === 'string' ? o.message : ''
  switch (o.code) {
    case '23505':
      return new PairError('NIGHT_EXISTS')
    case '23514':
      return new PairError('INVALID')
    case '22023':
      return new PairError('INVALID', message ? `${message}.` : undefined)
  }
  return toPairError(e)
}

/** The player-facing messages say "you" and "your partner". Admins pick both players. */
const ADMIN_MESSAGES: Partial<Record<PairErrorCode, string>> = {
  ALREADY_ON_TEAM: 'Player 1 is already on a team that night.',
  PARTNER_ON_TEAM: 'Player 2 is already on a team that night.',
  SELF_PARTNER: 'Pick two different players.',
  PARTNER_UNAVAILABLE: "One of those players isn't available (archived or deleted).",
  FULL: 'Every team spot is taken. Raise the capacity in Setup first.',
  FORBIDDEN: 'Only admins can change the teams.',
  UNAVAILABLE: 'Adding and removing teams needs the 20261214000000_pair_nights_admin migration.',
}

/** The message for an admin's Add team / Remove failure. */
export const adminPairMessage = (e: PairError): string => ADMIN_MESSAGES[e.code] ?? e.message
