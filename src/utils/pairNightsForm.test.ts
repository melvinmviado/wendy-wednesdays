import { describe, expect, it } from 'vitest'
import { demoPairNight } from '@/data/pairNightsDemo'
import type { PairNight } from '@/types/pairs'
import { checkNightForm, isNightDirty, newNightValues, shiftNightDates, toNightFormValues, validateNightInput, type NightFormValues } from './pairNightsForm'

const TZ = 'America/Toronto'
const NOW = new Date('2026-12-17T15:00:00Z') // Thu Dec 17, 10 AM Toronto
const night = (date = '2026-12-23', teamCount = 0): PairNight => ({ ...demoPairNight(date), teamCount })
const ctx = (over: Partial<Parameters<typeof checkNightForm>[1]> = {}) => ({
  sessionDate: null,
  timeZone: TZ,
  now: NOW,
  teamCount: 0,
  takenDates: ['2026-12-23', '2026-12-30'],
  ...over,
})
const jan6: NightFormValues = {
  start: '2027-01-06T20:00',
  end: '2027-01-06T22:00',
  open: '',
  cutoff: '2027-01-05T20:00',
  capacity: '12',
  format: 'fixed_pairs',
  counts: false,
}

describe('newNightValues', () => {
  it('starts on the first free Wednesday, 8-10 PM, closing Tuesday 8 PM, 12 teams, no points', () => {
    expect(newNightValues(NOW, TZ, ['2026-12-23', '2026-12-30'])).toEqual(jan6)
  })

  it('uses today on a Wednesday before 8 PM, and next week after', () => {
    expect(newNightValues(new Date('2026-12-23T22:00:00Z'), TZ, []).start).toBe('2026-12-23T20:00') // 5 PM
    expect(newNightValues(new Date('2026-12-24T02:00:00Z'), TZ, []).start).toBe('2026-12-30T20:00') // 9 PM
  })
})

describe('toNightFormValues', () => {
  it("shows a night's instants as Toronto wall-clock time", () => {
    expect(toNightFormValues(night())).toEqual({
      start: '2026-12-23T20:00',
      end: '2026-12-23T22:00',
      open: '',
      cutoff: '2026-12-22T20:00',
      capacity: '12',
      format: 'fixed_pairs',
      counts: false,
    })
  })
})

describe('checkNightForm', () => {
  it('turns valid values into instants, taking a new night\'s date from its start', () => {
    const { errors, input } = checkNightForm(jan6, ctx())
    expect(errors).toEqual({})
    expect(input).toMatchObject({ sessionDate: '2027-01-06', capacity: 12, format: 'fixed_pairs', countsForLeaderboard: false, timezone: TZ })
    expect(input?.eventStartAt.toISOString()).toBe('2027-01-07T01:00:00.000Z')
    expect(input?.registrationCutoffAt.toISOString()).toBe('2027-01-06T01:00:00.000Z')
    expect(input?.registrationOpenAt).toBeNull()
  })

  it.each([
    ['a Thursday', { start: '2027-01-07T20:00', end: '2027-01-07T22:00' }, 'start', 'Nights are on Wednesdays.'],
    ['a taken Wednesday', { start: '2026-12-30T20:00', end: '2026-12-30T22:00', cutoff: '2026-12-29T20:00' }, 'start', 'That Wednesday already has a night. Edit it instead.'],
    ['an end before the start', { end: '2027-01-06T19:00' }, 'end', 'The night must end after it starts.'],
    ['a cutoff after the start', { cutoff: '2027-01-06T20:01' }, 'cutoff', 'Registration must close at or before the start.'],
    ['an open time after the cutoff', { open: '2027-01-05T21:00' }, 'open', 'Registration must open before it closes.'],
    ['a capacity of 0', { capacity: '0' }, 'capacity', 'Use a whole number from 1 to 100.'],
    ['a capacity over 100', { capacity: '101' }, 'capacity', 'Use a whole number from 1 to 100.'],
    ['half a team', { capacity: '2.5' }, 'capacity', 'Use a whole number from 1 to 100.'],
    ['no start', { start: '' }, 'start', 'Enter a date and time.'],
  ] as const)('refuses %s', (_, change, field, message) => {
    const { errors, input } = checkNightForm({ ...jan6, ...change }, ctx())
    expect(errors[field]).toBe(message)
    expect(input).toBeNull()
  })

  it('keeps an edited night on its own date', () => {
    const values = { ...toNightFormValues(night()), start: '2026-12-30T20:00', end: '2026-12-30T22:00' }
    expect(checkNightForm(values, ctx({ sessionDate: '2026-12-23' })).errors.start).toMatch(/same Wednesday/)
  })

  it('never strands a registered team', () => {
    const base = toNightFormValues(night())
    const c = ctx({ sessionDate: '2026-12-23', teamCount: 5 })
    expect(checkNightForm({ ...base, capacity: '4' }, c).errors.capacity).toBe("5 teams are registered, so the capacity can't go below that.")
    expect(checkNightForm({ ...base, capacity: '5' }, c).errors).toEqual({})
    expect(checkNightForm({ ...base, format: 'individual' }, c).errors.format).toMatch(/^5 teams are registered\. Remove them/)
    expect(checkNightForm({ ...base, format: 'individual' }, ctx({ sessionDate: '2026-12-23' })).errors).toEqual({})
  })

  it('only warns about the past', () => {
    const values = toNightFormValues(night())
    const { errors, warnings, input } = checkNightForm(values, ctx({ sessionDate: '2026-12-23', now: new Date('2026-12-23T12:00:00Z') }))
    expect(errors).toEqual({})
    expect(warnings.cutoff).toBe('This is in the past, so registration will be closed.')
    expect(warnings.start).toBeUndefined()
    expect(input).not.toBeNull()
  })
})

describe('validateNightInput', () => {
  it('accepts the seeded nights', () => {
    expect(validateNightInput(demoPairNight('2026-12-23'))).toBeNull()
  })

  it('mirrors the table checks and trigger', () => {
    const ok = demoPairNight('2026-12-23')
    expect(validateNightInput({ ...ok, sessionDate: '2026-12-24' })).toBe('Nights are on Wednesdays.')
    expect(validateNightInput({ ...ok, sessionDate: '2026-12-30' })).toBe('The night must start on its own date.')
    expect(validateNightInput({ ...ok, capacity: 101 })).toMatch(/1 to 100/)
    expect(validateNightInput({ ...ok, timezone: 'Mars/Olympus' })).toBe('Unknown time zone.')
    expect(validateNightInput({ ...ok, registrationCutoffAt: new Date(ok.eventStartAt.getTime() + 1) })).toMatch(/close at or before/)
    expect(validateNightInput({ ...ok, registrationOpenAt: ok.registrationCutoffAt })).toMatch(/open before it closes/)
  })
})

describe('isNightDirty', () => {
  it('ignores spaces around the capacity, and notices the points switch', () => {
    expect(isNightDirty(jan6, { ...jan6, capacity: ' 12 ' })).toBe(false)
    expect(isNightDirty(jan6, { ...jan6, counts: true })).toBe(true)
  })
})

describe('shiftNightDates', () => {
  it('moves the end and registration times with a new start, keeping their times of day', () => {
    const withOpen = { ...jan6, open: '2026-12-30T09:00' }
    expect(shiftNightDates(withOpen, '2027-01-13T20:00')).toMatchObject({
      start: '2027-01-13T20:00',
      end: '2027-01-13T22:00',
      cutoff: '2027-01-12T20:00',
      open: '2027-01-06T09:00',
    })
  })

  it('leaves the others alone for a time change on the same day, or a half-typed value', () => {
    expect(shiftNightDates(jan6, '2027-01-06T19:00')).toEqual({ ...jan6, start: '2027-01-06T19:00' })
    expect(shiftNightDates(jan6, '')).toEqual({ ...jan6, start: '' })
  })
})
