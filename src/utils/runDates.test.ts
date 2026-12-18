import { describe, expect, it } from 'vitest'
import { nearbyRuns, parseRunDate, shiftRunDate, tonightsRun } from './runDates'

describe('runDates', () => {
  it('accepts only real Wednesdays', () => {
    expect(parseRunDate('2026-12-23')).toBe('2026-12-23')
    expect(parseRunDate('2026-12-24')).toBeNull() // Thursday
    expect(parseRunDate('2026-02-31')).toBeNull()
    expect(parseRunDate('soon')).toBeNull()
    expect(parseRunDate(null)).toBeNull()
  })

  it('moves by whole weeks across months and daylight saving', () => {
    expect(shiftRunDate('2026-12-30', 1)).toBe('2027-01-06')
    expect(shiftRunDate('2026-11-04', -1)).toBe('2026-10-28')
  })

  it("offers tonight's run after the page rolled over, on Wednesday only", () => {
    // Wed Dec 16, 10:30 PM Toronto: the coming run is already Dec 23.
    expect(tonightsRun(new Date('2026-12-17T03:30:00Z'), '2026-12-23')).toBe('2026-12-16')
    // Wed Dec 16, 7 PM: tonight is still the coming run.
    expect(tonightsRun(new Date('2026-12-17T00:00:00Z'), '2026-12-16')).toBeNull()
    // Thu Dec 17 in Toronto: nothing to offer.
    expect(tonightsRun(new Date('2026-12-17T15:00:00Z'), '2026-12-23')).toBeNull()
  })

  it('lists nearby runs in order, keeping one from further away', () => {
    expect(nearbyRuns('2026-12-23', 1, 1)).toEqual(['2026-12-16', '2026-12-23', '2026-12-30'])
    expect(nearbyRuns('2026-12-23', 0, 0, '2026-10-07')).toEqual(['2026-10-07', '2026-12-23'])
  })
})
