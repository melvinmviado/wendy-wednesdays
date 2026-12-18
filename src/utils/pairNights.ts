import type { PairNight, PairPlayer, PairTeam } from '@/types/pairs'

// Pure rules for Fixed Pairing Nights. Everything compares instants, never wall-clock strings, so
// results do not depend on the viewer's time zone. Date labels use the night's own zone.

/** How long before a break's first night the leaderboard banner appears. */
export const BREAK_BANNER_LEAD_DAYS = 14
const DAY_MS = 86_400_000

const byDate = (a: PairNight, b: PairNight) => a.sessionDate.localeCompare(b.sessionDate)

/** Adds days to a YYYY-MM-DD date (calendar arithmetic, no zone involved). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** "Dec 23" for a YYYY-MM-DD date. */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d)))
}

/** "Wed, Dec 23" for a YYYY-MM-DD date. */
export function weekdayDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

/** "Dec 23", "Dec 23 & Dec 30", "Dec 23, Dec 30 & Jan 6". */
export function listDates(dates: string[]): string {
  const labels = dates.map(shortDate)
  return labels.length <= 1 ? (labels[0] ?? '') : `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`
}

/** Fixed Pairing Nights that should have a tab: not over yet, and registration has opened. */
export function getVisiblePairNights(nights: PairNight[], now: Date): PairNight[] {
  const t = now.getTime()
  return nights
    .filter(
      (n) =>
        n.format === 'fixed_pairs' &&
        t < n.eventEndAt.getTime() &&
        (n.registrationOpenAt === null || t >= n.registrationOpenAt.getTime()),
    )
    .sort(byDate)
}

/** The night the toggle starts on: the earliest one that has not ended. */
export function defaultPairNight(nights: PairNight[], now: Date): PairNight | null {
  return [...nights].sort(byDate).find((n) => now.getTime() < n.eventEndAt.getTime()) ?? null
}

/**
 * The break's first night has come (`today` = Toronto "YYYY-MM-DD"). The banner shows two weeks
 * earlier, but the season is only "paused" from that night on (RV-P-07).
 */
export const breakStarted = (hb: HolidayBreak | null | undefined, today: string): boolean =>
  !!hb && hb.dates.length > 0 && today >= hb.dates[0]

export interface HolidayBreak {
  /** The non-counting nights, YYYY-MM-DD, in order. */
  dates: string[]
  /** The Wednesday regular play resumes (a week after the last night). */
  resumesOn: string
  /** Every night in it is a Fixed Pairing Night (an admin can also make individual no-points nights). */
  allFixedPairs: boolean
}

/**
 * The break the leaderboard should announce, if any. Nights that award no season points, a week
 * apart, form one break. It shows from BREAK_BANNER_LEAD_DAYS before its first night starts until
 * its last night ends.
 */
export function getHolidayBreak(nights: PairNight[], now: Date): HolidayBreak | null {
  const off = nights.filter((n) => !n.countsForLeaderboard).sort(byDate)
  const groups: PairNight[][] = []
  for (const n of off) {
    const last = groups[groups.length - 1]
    if (last && addDays(last[last.length - 1].sessionDate, 7) === n.sessionDate) last.push(n)
    else groups.push([n])
  }
  const t = now.getTime()
  const current = groups.find((g) => {
    const from = g[0].eventStartAt.getTime() - BREAK_BANNER_LEAD_DAYS * DAY_MS
    return t >= from && t < g[g.length - 1].eventEndAt.getTime()
  })
  if (!current) return null
  const dates = current.map((n) => n.sessionDate)
  return { dates, resumesOn: addDays(dates[dates.length - 1], 7), allFixedPairs: current.every((n) => n.format === 'fixed_pairs') }
}

/**
 * Non-counting nights an admin might be about to record results for: from 6 days before one
 * starts until 6 days after it ends (always clear of the regular nights either side).
 */
export function getNonCountingNightsNear(nights: PairNight[], now: Date): PairNight[] {
  const t = now.getTime()
  return nights
    .filter((n) => !n.countsForLeaderboard && t >= n.eventStartAt.getTime() - 6 * DAY_MS && t < n.eventEndAt.getTime() + 6 * DAY_MS)
    .sort(byDate)
}

export type RegistrationWindow = 'not_open' | 'open' | 'closed'

export function registrationWindow(night: PairNight, now: Date): RegistrationWindow {
  const t = now.getTime()
  if (night.registrationOpenAt && t < night.registrationOpenAt.getTime()) return 'not_open'
  return t < night.registrationCutoffAt.getTime() ? 'open' : 'closed'
}

/** Team spots still free, never negative. */
export function teamSpotsLeft(capacity: number, teamCount: number): number {
  return Math.max(0, capacity - teamCount)
}

/** "Ada & Ben": registrant first. Derived, never stored. */
export function teamName(players: Pick<PairPlayer, 'name' | 'slot'>[]): string {
  return [...players].sort((a, b) => a.slot - b.slot).map((p) => p.name).join(' & ')
}

export interface PartnerOption {
  id: string
  name: string
  /** On another team that night: shown, but not pickable. */
  taken: boolean
}

/**
 * Who can be picked as Player 2: active roster players other than `meId`, sorted by name. Players
 * on a team that night are marked taken, except those on `ownTeamId` (your current partner stays
 * pickable while you edit).
 */
export function getPartnerOptions(
  players: { id: string; name: string; archivedAt?: string | null }[],
  teams: PairTeam[],
  meId: string | null,
  ownTeamId: string | null = null,
): PartnerOption[] {
  const taken = new Set(teams.filter((t) => t.teamId !== ownTeamId).flatMap((t) => t.players.map((p) => p.playerId)))
  return players
    .filter((p) => !p.archivedAt && p.id !== meId)
    .map((p) => ({ id: p.id, name: p.name, taken: taken.has(p.id) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
