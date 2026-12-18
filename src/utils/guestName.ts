import { normalizeName } from './rsvpState'

/** Matches the database: guest names are 2 to 40 characters. */
export const GUEST_NAME_MIN = 2
export const GUEST_NAME_MAX = 40

/** Trim and collapse inner whitespace, as the server stores it. */
export const cleanGuestName = (name: string) => name.trim().replace(/\s+/g, ' ')

/**
 * The name's length as set_rsvp / admin_rename_guest_rsvp count it: `char_length` (code points, so
 * an emoji is 1) of `btrim(regexp_replace(name, '\s+', ' ', 'g'))`. Which characters Postgres
 * counts as `\s` depends on the database locale, so this gives a range: `low` collapses every
 * Unicode space (as JS does), `high` only ASCII ones. The client refuses only outside both.
 */
export function guestNameLength(name: string): { low: number; high: number } {
  const codePoints = (s: string) => [...s].length
  const ascii = name.replace(/[ \t\n\v\f\r]+/g, ' ').replace(/^ +| +$/g, '')
  return { low: codePoints(cleanGuestName(name)), high: codePoints(ascii) }
}

const tooShort = (name: string) => guestNameLength(name).high < GUEST_NAME_MIN
const tooLong = (name: string) => guestNameLength(name).low > GUEST_NAME_MAX

interface Named {
  id: string
  name: string
}

/**
 * Error message for a guest's new name, or null if it is fine. The server re-checks every rule
 * (and is the authority); this gives instant feedback. `players` is the active roster, `guests`
 * the other guests on the list. `selfId` is the guest being renamed, so keeping or re-casing
 * their own name is allowed.
 */
export function validateGuestName(name: string, players: Named[], guests: Named[], selfId: string): string | null {
  const clean = cleanGuestName(name)
  if (!clean) return 'Enter a name.'
  if (tooShort(name)) return `Use at least ${GUEST_NAME_MIN} characters.`
  if (tooLong(name)) return `Keep the name to ${GUEST_NAME_MAX} characters or fewer.`
  if (/[\u0000-\u001f\u007f]/.test(clean)) return 'Remove special characters from the name.'
  const key = normalizeName(clean)
  const player = players.find((p) => normalizeName(p.name) === key)
  if (player) return `"${player.name}" is already a player.`
  if (guests.some((g) => g.id !== selfId && normalizeName(g.name) === key)) return 'Another guest on the list already has that name.'
  return null
}

export interface GuestNameProblem {
  message: string
  /** The typed name is this roster player: offer "Yes, I'm …" instead. */
  player?: Named
}

/**
 * What set_rsvp would refuse about a new guest name, checked before the Confirm step. It mirrors
 * the server exactly and no further: 2 to 40 characters once trimmed and collapsed, no control
 * characters (RV004), and not an active player's name (RV005). Duplicate guests are left to the
 * server, because the same name from this device is your own row coming back.
 */
export function checkNewGuestName(name: string, players: Named[]): GuestNameProblem | null {
  const clean = cleanGuestName(name)
  if (tooShort(name) || tooLong(name) || /[\u0000-\u001f\u007f]/.test(clean)) {
    return { message: `Use ${GUEST_NAME_MIN} to ${GUEST_NAME_MAX} characters for your name.` }
  }
  const key = normalizeName(clean)
  const player = players.find((p) => normalizeName(p.name) === key)
  return player ? { message: `That name is already a player. Did you mean ${player.name}?`, player } : null
}
