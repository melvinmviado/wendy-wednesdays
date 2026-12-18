import { describe, expect, it } from 'vitest'
import { describeForScreenReader, getDockView, spotsLeftText, type DockInput } from './rsvpDockView'

const base: DockInput = {
  phase: 'open', loading: false, failed: false, sessionDate: '2026-11-25', inCount: 16, capacity: 24,
  waitlistCount: 0, myStatus: null, myWaitlistPosition: null,
}
const view = (over: Partial<DockInput> = {}) => getDockView({ ...base, ...over })

describe('spotsLeftText', () => {
  it('one wording for the count', () => {
    expect(spotsLeftText(18, 24)).toBe('6 spots left')
    expect(spotsLeftText(23, 24)).toBe('1 spot left')
    expect(spotsLeftText(24, 24)).toBe('Full')
    expect(spotsLeftText(30, 24)).toBe('Full')
  })
})

describe('getDockView', () => {
  it('is loading until the first read, and an error only once it has failed', () => {
    expect(view({ phase: null, sessionDate: null, capacity: null, loading: true })).toEqual({ kind: 'loading' })
    expect(view({ phase: null, sessionDate: null, capacity: null, loading: false, failed: true })).toEqual({ kind: 'error' })
    expect(view({ phase: null, sessionDate: null, capacity: null, loading: true, failed: true })).toEqual({ kind: 'loading' })
  })

  it('open: line 1 is date and spots left, line 2 the way into the list', () => {
    expect(view()).toEqual({
      kind: 'open', title: 'Wed, Nov 25 · 8 spots left', detail: "See who's playing", urgent: false,
      label: "Wed, Nov 25 · 8 spots left. See who's playing",
    })
    expect(view({ myStatus: 'out' }).kind).toBe('open') // cancelled people can rejoin
  })

  it('the countdown gets line 2 to itself, marked urgent', () => {
    expect(view({ closesIn: '3h 15m' })).toMatchObject({ title: 'Wed, Nov 25 · 8 spots left', detail: 'Closes in 3h 15m', urgent: true })
    expect(view({ closesIn: '3h 15m' })).toMatchObject({ label: "Wed, Nov 25 · 8 spots left. RSVPs close in 3h 15m. See who's playing" })
  })

  it('confirmed: same count wording, no "Next Run" prefix', () => {
    expect(view({ myStatus: 'in', inCount: 18 })).toMatchObject({ kind: 'going', title: 'Wed, Nov 25 · 6 spots left' })
    expect(view({ myStatus: 'in', inCount: 18 })).toMatchObject({ label: expect.stringContaining("You're going") })
  })

  it('full: offers the next waitlist number', () => {
    expect(view({ phase: 'full', inCount: 24 })).toMatchObject({ kind: 'full', title: 'Wed, Nov 25 · Full', joinNumber: 1 })
    expect(view({ phase: 'full', inCount: 24, waitlistCount: 3 })).toMatchObject({ kind: 'full', joinNumber: 4, label: expect.stringContaining('3 on the waitlist') })
  })

  it('full and joined: shows the waitlist place', () => {
    expect(view({ phase: 'full', inCount: 24, waitlistCount: 2, myStatus: 'in', myWaitlistPosition: 2 })).toMatchObject({
      kind: 'waitlisted', title: 'Wed, Nov 25 · Full', waitlistPosition: 2, label: expect.stringContaining("You're number 2 on the waitlist"),
    })
  })

  it('a confirmed player stays "going" even when the run is full', () => {
    expect(view({ phase: 'full', inCount: 24, myStatus: 'in' }).kind).toBe('going')
  })

  it('locked: no action, headcount, and read-only status for those who are in', () => {
    expect(view({ phase: 'locked', inCount: 24, closesIn: '1 min' })).toMatchObject({
      kind: 'locked', title: 'Wed, Nov 25 · RSVPs closed', detail: '24 going', urgent: false, mine: null, waitlistPosition: null,
    })
    expect(view({ phase: 'locked', myStatus: 'in' })).toMatchObject({ kind: 'locked', mine: 'going' })
    expect(view({ phase: 'locked', myStatus: 'in', myWaitlistPosition: 3 })).toMatchObject({ mine: 'waitlist', waitlistPosition: 3 })
    expect(view({ phase: 'locked', myStatus: 'out' })).toMatchObject({ mine: null })
  })

  it('upcoming: when RSVPs open goes on line 2', () => {
    expect(view({ phase: 'upcoming', opensAt: 'Wed, Nov 18, 9:00 AM EST' })).toMatchObject({ title: 'Wed, Nov 25', detail: 'RSVPs open Wed, Nov 18, 9:00 AM EST' })
  })

  it('live: the banner, whatever your status', () => {
    expect(view({ phase: 'live' })).toMatchObject({ kind: 'live', title: 'Live now', detail: "See tonight's roster" })
    expect(view({ phase: 'live', myStatus: 'in' }).kind).toBe('live')
  })
})

describe('describeForScreenReader', () => {
  it('says only your own status and the phase, never the headcount', () => {
    expect(describeForScreenReader(view())).toBe('')
    expect(describeForScreenReader(view({ inCount: 3 }))).toBe(describeForScreenReader(view({ inCount: 20 })))
    expect(describeForScreenReader(view({ myStatus: 'in' }))).toBe("You're going.")
    expect(describeForScreenReader(view({ myStatus: 'in', inCount: 5 }))).toBe("You're going.")
    expect(describeForScreenReader(view({ phase: 'full', inCount: 24, waitlistCount: 1, myStatus: 'in', myWaitlistPosition: 1 }))).toBe("You're number 1 on the waitlist.")
    expect(describeForScreenReader(view({ phase: 'locked', myStatus: 'in' }))).toBe("RSVPs are closed. You're going.")
    expect(describeForScreenReader(view({ phase: 'live' }))).toBe('Live run in progress.')
    expect(describeForScreenReader({ kind: 'loading' })).toBe('')
  })
})
