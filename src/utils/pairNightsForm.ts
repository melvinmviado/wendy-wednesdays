import { datetimeLocalToUtcIso, isValidTimeZone, localDateInZone, utcIsoToDatetimeLocal } from '@/lib/datetime'
import type { NightFormat, PairNight, PairNightInput } from '@/types/pairs'
import { cutoffBefore } from './eventSettingsForm'
import { addDays } from './pairNights'

// Rules for the admin "Fixed Pairing Nights" form (PairNightsPanel). Times are datetime-local text
// read as wall-clock time in the night's zone, like the event settings form.

export const NIGHT_CAPACITY_MAX = 100 // event_nights_capacity: between 1 and 100
export const DEFAULT_TEAM_CAPACITY = 12

export interface NightFormValues {
  start: string
  end: string
  /** Empty = registration opens right away. */
  open: string
  cutoff: string
  capacity: string
  format: NightFormat
  /** Awards season points. */
  counts: boolean
}

export type NightField = 'start' | 'end' | 'open' | 'cutoff' | 'capacity' | 'format'
export type NightMessages = Partial<Record<NightField, string>>

export interface NightFormContext {
  /** The night being edited, or null for a new one (its date then comes from the start). */
  sessionDate: string | null
  timeZone: string
  now: Date
  /** Teams already registered on this night (0 for a new one). */
  teamCount: number
  /** Dates that already have a night: a new one can't reuse them. */
  takenDates: string[]
}

export interface NightFormCheck {
  errors: NightMessages
  warnings: NightMessages
  /** Ready to save; null while there are errors. */
  input: PairNightInput | null
}

const weekdayOf = (date: string): number => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function toNightFormValues(night: PairNight, timeZone: string = night.timezone): NightFormValues {
  const local = (d: Date) => utcIsoToDatetimeLocal(d.toISOString(), timeZone)
  return {
    start: local(night.eventStartAt),
    end: local(night.eventEndAt),
    open: night.registrationOpenAt ? local(night.registrationOpenAt) : '',
    cutoff: local(night.registrationCutoffAt),
    capacity: String(night.capacity),
    format: night.format,
    counts: night.countsForLeaderboard,
  }
}

/**
 * A new night's starting values: the first Wednesday from today with no night yet whose 8 PM start
 * is still ahead. 8-10 PM, closing 24 hours before, 12 teams, no season points.
 */
export function newNightValues(now: Date, timeZone: string, takenDates: string[]): NightFormValues {
  const today = localDateInZone(now, timeZone)
  let day = addDays(today, (3 - weekdayOf(today) + 7) % 7)
  const startsAt = (d: string) => Date.parse(datetimeLocalToUtcIso(`${d}T20:00`, timeZone) ?? '')
  while (startsAt(day) <= now.getTime() || takenDates.includes(day)) day = addDays(day, 7)
  const start = `${day}T20:00`
  return {
    start,
    end: `${day}T22:00`,
    open: '',
    cutoff: cutoffBefore(start, 24, timeZone) ?? '',
    capacity: String(DEFAULT_TEAM_CAPACITY),
    format: 'fixed_pairs',
    counts: false,
  }
}

/** Mirrors the table's checks and its trigger, so the data layer refuses before a round trip. Null = fine. */
export function validateNightInput(input: PairNightInput): string | null {
  const t = (d: Date | null) => (d ? d.getTime() : NaN)
  const [start, end, cutoff] = [t(input.eventStartAt), t(input.eventEndAt), t(input.registrationCutoffAt)]
  if ([start, end, cutoff].some(Number.isNaN)) return 'Enter a valid date and time for each field.'
  if (!isValidTimeZone(input.timezone)) return 'Unknown time zone.'
  if (weekdayOf(input.sessionDate) !== 3) return 'Nights are on Wednesdays.'
  if (localDateInZone(input.eventStartAt, input.timezone) !== input.sessionDate) return 'The night must start on its own date.'
  if (start >= end) return 'The night must end after it starts.'
  if (cutoff > start) return 'Registration must close at or before the start.'
  if (input.registrationOpenAt && t(input.registrationOpenAt) >= cutoff) return 'Registration must open before it closes.'
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > NIGHT_CAPACITY_MAX) {
    return `Capacity must be a whole number from 1 to ${NIGHT_CAPACITY_MAX}.`
  }
  return null
}

export function checkNightForm(values: NightFormValues, ctx: NightFormContext): NightFormCheck {
  const { timeZone, now, teamCount } = ctx
  const errors: NightMessages = {}
  const warnings: NightMessages = {}
  const iso = (v: string) => (v.trim() ? datetimeLocalToUtcIso(v, timeZone) : null)
  const at = { start: iso(values.start), end: iso(values.end), cutoff: iso(values.cutoff), open: iso(values.open) }
  for (const f of ['start', 'end', 'cutoff'] as const) if (!at[f]) errors[f] = 'Enter a date and time.'
  if (values.open.trim() && !at.open) errors.open = 'Enter a date and time, or clear it to open right away.'

  const ms = (v: string | null) => (v ? Date.parse(v) : NaN)
  const date = at.start ? localDateInZone(at.start, timeZone) : null
  if (date && weekdayOf(date) !== 3) errors.start = 'Nights are on Wednesdays.'
  else if (date && ctx.sessionDate && date !== ctx.sessionDate) errors.start = 'Keep the start on the same Wednesday. Add a new night for another date.'
  else if (date && !ctx.sessionDate && ctx.takenDates.includes(date)) errors.start = 'That Wednesday already has a night. Edit it instead.'
  if (at.start && at.end && ms(at.start) >= ms(at.end)) errors.end = 'The night must end after it starts.'
  if (at.cutoff && at.start && ms(at.cutoff) > ms(at.start)) errors.cutoff = 'Registration must close at or before the start.'
  if (at.open && at.cutoff && ms(at.open) >= ms(at.cutoff)) errors.open = 'Registration must open before it closes.'

  const cap = Number(values.capacity)
  if (values.capacity.trim() === '' || !Number.isInteger(cap) || cap < 1 || cap > NIGHT_CAPACITY_MAX) {
    errors.capacity = `Use a whole number from 1 to ${NIGHT_CAPACITY_MAX}.`
  } else if (values.format === 'fixed_pairs' && cap < teamCount) {
    errors.capacity = `${teamCount} teams are registered, so the capacity can't go below that.`
  }
  if (values.format !== 'fixed_pairs' && teamCount > 0) {
    errors.format = `${teamCount} ${teamCount === 1 ? 'team is' : 'teams are'} registered. Remove them before switching to individual RSVPs.`
  }

  if (at.start && ms(at.start) < now.getTime() && !errors.start) warnings.start = 'This start time is in the past.'
  if (at.cutoff && ms(at.cutoff) < now.getTime() && !errors.cutoff) warnings.cutoff = 'This is in the past, so registration will be closed.'

  const input: PairNightInput | null =
    Object.keys(errors).length === 0 && date && at.start && at.end && at.cutoff
      ? {
          sessionDate: ctx.sessionDate ?? date,
          format: values.format,
          countsForLeaderboard: values.counts,
          capacity: cap,
          timezone: timeZone,
          eventStartAt: new Date(at.start),
          eventEndAt: new Date(at.end),
          registrationOpenAt: at.open ? new Date(at.open) : null,
          registrationCutoffAt: new Date(at.cutoff),
        }
      : null
  return { errors, warnings, input }
}

const DATE_PART = /^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2})$/

/**
 * A new night's start moved to another day: its end and registration times move by the same
 * number of days, keeping their times of day, so they don't stay behind on the old Wednesday.
 * Anything not a full date and time (being typed, or empty) is left as it is.
 */
export function shiftNightDates(values: NightFormValues, nextStart: string): NightFormValues {
  const from = DATE_PART.exec(values.start)?.[1]
  const to = DATE_PART.exec(nextStart)?.[1]
  const out = { ...values, start: nextStart }
  if (!from || !to || from === to) return out
  const days = Math.round((Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / 86_400_000)
  if (!Number.isFinite(days)) return out
  const move = (v: string) => {
    const m = DATE_PART.exec(v)
    return m ? `${addDays(m[1], days)}${m[2]}` : v
  }
  return { ...out, end: move(values.end), cutoff: move(values.cutoff), open: move(values.open) }
}

export const isNightDirty =(a: NightFormValues, b: NightFormValues): boolean =>
  a.start !== b.start ||
  a.end !== b.end ||
  a.open !== b.open ||
  a.cutoff !== b.cutoff ||
  a.capacity.trim() !== b.capacity.trim() ||
  a.format !== b.format ||
  a.counts !== b.counts
