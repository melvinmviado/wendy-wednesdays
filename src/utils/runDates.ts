import { localDateInZone } from '@/lib/datetime'
import { SESSION_TIME_ZONE, SESSION_WEEKDAY } from './rsvpSchedule'

// Choosing a run (a Wednesday) on the admin courts page. Dates are "YYYY-MM-DD" calendar dates;
// adding days never involves a time of day, so daylight saving cannot shift them.

const pad = (n: number) => String(n).padStart(2, '0')

const toUtc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

const fromUtc = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

/** "?date=2026-11-25": a real calendar date that is a Wednesday, else null. */
export function parseRunDate(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const d = toUtc(value)
  return !Number.isNaN(d.getTime()) && fromUtc(d) === value && d.getUTCDay() === SESSION_WEEKDAY ? value : null
}

/** The run `weeks` weeks later (negative: earlier). */
export function shiftRunDate(date: string, weeks: number): string {
  const d = toUtc(date)
  d.setUTCDate(d.getUTCDate() + weeks * 7)
  return fromUtc(d)
}

/**
 * Tonight's run once the page has rolled over to next week: after 10 PM on a Wednesday the coming
 * run is the next one, but tonight's board (and its activity) is still what an admin wants. Null
 * on any other day, or while tonight is still the coming run.
 */
export function tonightsRun(now: Date, comingRun: string, timeZone: string = SESSION_TIME_ZONE): string | null {
  const today = localDateInZone(now, timeZone)
  return today && today !== comingRun && toUtc(today).getUTCDay() === SESSION_WEEKDAY ? today : null
}

/** The runs to offer in the picker: `before` weeks back to `after` weeks ahead of `center`, plus `extra` if outside. */
export function nearbyRuns(center: string, before: number, after: number, extra?: string): string[] {
  const runs = Array.from({ length: before + after + 1 }, (_, i) => shiftRunDate(center, i - before))
  if (extra && !runs.includes(extra)) runs.push(extra)
  return runs.sort()
}
