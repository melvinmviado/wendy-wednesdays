import type { CourtData, PlayerScore } from '@/types/leaderboard'
import type { SavedPlacement } from '@/utils/weeklyEntry'
import { localDateInZone } from '@/lib/datetime'
import { SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'

// Display and guard helpers for the weekly-entry screen. None of them change scoring: points and
// the rows Save writes still come from utils/weeklyEntry.ts.

export const SEASON_WEEKS = [1, 2, 3, 4, 5, 6, 7, 8] as const

/** Select All asks first when it would seat more players than this. */
export const SELECT_ALL_CONFIRM_OVER = 8

/** What a week already holds in the database: attended players and the played_on date. */
export interface RecordedWeek {
  count: number
  playedOn: string | null
}
export type RecordedWeeks = Map<number, RecordedWeek>

/** The first week with no saved results; Week 8 when every week is recorded. */
export function pickDefaultWeek(recorded: RecordedWeeks): number {
  for (const w of SEASON_WEEKS) if (!(recorded.get(w)?.count)) return w
  return SEASON_WEEKS[SEASON_WEEKS.length - 1]
}

/** Who sits where and for how many points: what Save would write. Names don't count. */
export const placementKey = (courts: CourtData[]): string =>
  JSON.stringify(courts.map((c) => c.slots.map((s) => [s.playerId, s.points])))

/** A week's saved attended rows in a fixed order, to tell whether someone else saved in between. */
export const placementsKey = (rows: SavedPlacement[]): string =>
  JSON.stringify(
    rows
      .map((r) => [r.playerId, r.courtNumber ?? null, r.finishOrder ?? null, r.points] as const)
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)),
  )

/** "YYYY-MM-DD" of the latest Wednesday on or before `now`, in America/Toronto. */
export function mostRecentWednesday(now: Date, timeZone: string = SESSION_TIME_ZONE): string {
  const today = localDateInZone(now, timeZone)
  const [y, m, d] = today.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() - 3 + 7) % 7))
  return date.toISOString().slice(0, 10)
}

/**
 * What the "Played on" field starts with. `known` = the recorded weeks loaded without error.
 * A stored date is kept, a recorded week with no date stays blank, a week with nothing stored gets
 * the latest Wednesday, and while it isn't known yet the field is blank (never a guess).
 */
export function defaultPlayedOn(rec: RecordedWeek | undefined, known: boolean, now: Date): string {
  if (!known) return ''
  if (rec?.playedOn) return rec.playedOn
  if (rec?.count) return ''
  return mostRecentWednesday(now)
}

/**
 * Whether a save writes the "Played on" date. An admin edit is written when it differs from what
 * is stored. An untouched default is written only for a week known to have no stored date, so a
 * recorded week's date is never replaced by a guess.
 */
export function shouldWritePlayedOn(args: { playedOn: string; touched: boolean; known: boolean; rec: RecordedWeek | undefined }): boolean {
  const { playedOn, touched, known, rec } = args
  if (!playedOn) return false
  if (touched) return playedOn !== rec?.playedOn
  return known && !rec?.playedOn
}

/** "Dec 16" for a "YYYY-MM-DD" date, or '' when it isn't one. */
export function formatPlayedOn(date: string | null | undefined): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return ''
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

export const ordinal = (place: 1 | 2) => (place === 1 ? '1st' : '2nd')

/** "C3 · 1st": the short seat label on roster chips. */
export const seatLabel = (courtNumber: number, place: 1 | 2) => `C${courtNumber} · ${ordinal(place)}`

/** Where a slot is: court, team place and partner number. */
export interface SlotPosition {
  courtNumber: number
  teamPlace: 1 | 2
  playerIndex: 1 | 2
}

export function findSlot(courts: CourtData[], slotId: string | null): SlotPosition | null {
  if (!slotId) return null
  for (const c of courts) {
    const s = c.slots.find((x) => x.slotId === slotId)
    if (s) return { courtNumber: c.courtNumber, teamPlace: s.teamPlace, playerIndex: s.playerIndex }
  }
  return null
}

export function findPlayerSeat(courts: CourtData[], playerId: string): SlotPosition | null {
  for (const c of courts) {
    const s = c.slots.find((x) => x.playerId === playerId)
    if (s) return { courtNumber: c.courtNumber, teamPlace: s.teamPlace, playerIndex: s.playerIndex }
  }
  return null
}

/**
 * Where the next roster tap goes: the targeted empty slot, else the first open slot, else the
 * first slot of a new court (seatPlayer adds one).
 */
export function nextSeatTarget(courts: CourtData[], targetSlotId: string | null): SlotPosition & { targeted: boolean } {
  const target = findSlot(courts, targetSlotId)
  if (target) return { ...target, targeted: true }
  for (const c of courts) {
    const open = c.slots.find((s) => !s.playerId)
    if (open) return { courtNumber: c.courtNumber, teamPlace: open.teamPlace, playerIndex: open.playerIndex, targeted: false }
  }
  return { courtNumber: courts.length + 1, teamPlace: 1, playerIndex: 1, targeted: false }
}

/**
 * Swap a court's 1st and 2nd place teams: partner 1 with partner 1, partner 2 with partner 2.
 * Points stay with the slots (as moveOrSwapPlayers does), so each team takes the other's points.
 * Other courts are untouched.
 */
export function swapCourtTeams(courts: CourtData[], courtNumber: number): CourtData[] {
  return courts.map((c) => {
    if (c.courtNumber !== courtNumber) return c
    const other = (teamPlace: 1 | 2, playerIndex: 1 | 2) =>
      c.slots.find((s) => s.teamPlace !== teamPlace && s.playerIndex === playerIndex)
    return {
      ...c,
      slots: c.slots.map((s) => {
        const o = other(s.teamPlace, s.playerIndex)
        return o ? { ...s, playerId: o.playerId, playerName: o.playerName } : s
      }),
    }
  })
}

/** Roster in name order (case-insensitive), so names are easy to find. */
export const sortByName = <T extends Pick<PlayerScore, 'name'>>(players: T[]): T[] =>
  [...players].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))

/** What to ask before saving, or null when nothing needs confirming. */
export interface SaveQuestion {
  title: string
  lines: string[]
  confirmLabel: string
  tone: 'danger' | 'primary'
}

/**
 * One pre-save question listing every issue: replacing saved results (only when the week had saved
 * rows and the seating changed), an empty week, and courts with fewer than four players.
 */
export function getSaveQuestion(args: {
  week: number
  savedCount: number
  changed: boolean
  seatedCount: number
  courtWarnings: string[]
}): SaveQuestion | null {
  const { week, savedCount, changed, seatedCount, courtWarnings } = args
  const replacing = savedCount > 0 && changed
  const empty = seatedCount === 0
  const lines: string[] = []
  if (empty) lines.push(`No players are seated, so everyone is marked absent for Week ${week}.`)
  if (!empty) lines.push(...courtWarnings)

  if (replacing) {
    return {
      title: `Week ${week} already has results for ${savedCount} ${savedCount === 1 ? 'player' : 'players'}. Replace them?`,
      lines: ['The saved results are overwritten and cannot be brought back.', ...lines],
      confirmLabel: `Replace Week ${week}`,
      tone: 'danger',
    }
  }
  if (empty) return { title: `Mark everyone absent for Week ${week}?`, lines, confirmLabel: 'Save empty week', tone: 'danger' }
  if (lines.length > 0) return { title: `Save Week ${week} with incomplete courts?`, lines, confirmLabel: 'Save anyway', tone: 'primary' }
  return null
}
