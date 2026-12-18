import { describe, expect, it } from 'vitest'
import { buildEmptyCourt, seatPlayer } from './weeklyEntry'
import {
  defaultPlayedOn,
  formatPlayedOn,
  getSaveQuestion,
  mostRecentWednesday,
  nextSeatTarget,
  pickDefaultWeek,
  placementsKey,
  seatLabel,
  shouldWritePlayedOn,
  sortByName,
  swapCourtTeams,
  type RecordedWeeks,
} from './weekEntryHelpers'

const rec = (weeks: number[]): RecordedWeeks => new Map(weeks.map((w) => [w, { count: 4, playedOn: null }]))

describe('pickDefaultWeek', () => {
  it('picks the first week with no results', () => {
    expect(pickDefaultWeek(new Map())).toBe(1)
    expect(pickDefaultWeek(rec([1, 2, 3]))).toBe(4)
    expect(pickDefaultWeek(rec([1, 2, 4]))).toBe(3)
  })
  it('a week with metadata but no attendees counts as not recorded', () => {
    expect(pickDefaultWeek(new Map([[1, { count: 0, playedOn: '2026-12-02' }]]))).toBe(1)
  })
  it('picks Week 8 when every week is recorded', () => {
    expect(pickDefaultWeek(rec([1, 2, 3, 4, 5, 6, 7, 8]))).toBe(8)
  })
})

describe('mostRecentWednesday', () => {
  it('is the same day on a Wednesday and the previous one otherwise (Toronto)', () => {
    expect(mostRecentWednesday(new Date('2026-12-16T23:00:00-05:00'))).toBe('2026-12-16')
    expect(mostRecentWednesday(new Date('2026-12-17T12:00:00-05:00'))).toBe('2026-12-16')
    expect(mostRecentWednesday(new Date('2026-12-15T12:00:00-05:00'))).toBe('2026-12-09')
  })
  it('uses the Toronto date, not UTC: 11 PM Tuesday in Toronto is already Wednesday in UTC', () => {
    expect(mostRecentWednesday(new Date('2026-12-16T04:00:00Z'))).toBe('2026-12-09')
  })
})

describe('played on (RV-E-01)', () => {
  const NOW = new Date('2026-12-17T15:00:00Z')
  const stored = { count: 4, playedOn: '2026-10-28' }
  it('keeps a stored date, leaves a recorded week without one blank, and fills a new week', () => {
    expect(defaultPlayedOn(stored, true, NOW)).toBe('2026-10-28')
    expect(defaultPlayedOn({ count: 4, playedOn: null }, true, NOW)).toBe('')
    expect(defaultPlayedOn(undefined, true, NOW)).toBe('2026-12-16')
  })
  it('is blank while the recorded weeks are unknown (still loading or failed)', () => {
    expect(defaultPlayedOn(undefined, false, NOW)).toBe('')
    expect(defaultPlayedOn(stored, false, NOW)).toBe('')
  })
  it('never writes an untouched value over a stored date, or when nothing is known', () => {
    expect(shouldWritePlayedOn({ playedOn: '2026-12-16', touched: false, known: true, rec: stored })).toBe(false)
    expect(shouldWritePlayedOn({ playedOn: '2026-12-16', touched: false, known: false, rec: undefined })).toBe(false)
    expect(shouldWritePlayedOn({ playedOn: '2026-12-16', touched: false, known: true, rec: undefined })).toBe(true)
  })
  it('writes an admin edit only when it differs from what is stored', () => {
    expect(shouldWritePlayedOn({ playedOn: '2026-12-16', touched: true, known: true, rec: stored })).toBe(true)
    expect(shouldWritePlayedOn({ playedOn: '2026-10-28', touched: true, known: true, rec: stored })).toBe(false)
    expect(shouldWritePlayedOn({ playedOn: '', touched: true, known: true, rec: stored })).toBe(false)
  })
})

describe('formatPlayedOn', () => {
  it('formats a date and ignores anything else', () => {
    expect(formatPlayedOn('2026-12-16')).toBe('Dec 16')
    expect(formatPlayedOn(null)).toBe('')
    expect(formatPlayedOn('soon')).toBe('')
  })
})

describe('placementsKey', () => {
  it('ignores row order but not placement or points', () => {
    const a = [
      { playerId: 'a', courtNumber: 1, finishOrder: 1, points: 4 },
      { playerId: 'b', courtNumber: 1, finishOrder: 2, points: 3 },
    ]
    expect(placementsKey([a[1], a[0]])).toBe(placementsKey(a))
    expect(placementsKey([{ ...a[0], points: 5 }, a[1]])).not.toBe(placementsKey(a))
  })
})

describe('swapCourtTeams', () => {
  const board = () => {
    let courts = [buildEmptyCourt(1, 2), buildEmptyCourt(2, 2)]
    for (const id of ['a', 'b', 'c', 'd', 'e']) courts = seatPlayer(courts, { id, name: id.toUpperCase() })
    return courts
  }

  it('swaps partner 1 with partner 1 and partner 2 with partner 2; points stay with the places', () => {
    const swapped = swapCourtTeams(board(), 1)
    expect(swapped[0].slots.map((s) => s.playerId)).toEqual(['c', 'd', 'a', 'b'])
    expect(swapped[0].slots.map((s) => s.points)).toEqual(board()[0].slots.map((s) => s.points))
    expect(swapped[1]).toEqual(board()[1])
  })

  it('works on a half-full court', () => {
    const swapped = swapCourtTeams(board(), 2)
    expect(swapped[1].slots.map((s) => s.playerId)).toEqual([null, null, 'e', null])
  })
})

describe('nextSeatTarget', () => {
  it('prefers the targeted slot, then the first open slot, then a new court', () => {
    const one = seatPlayer([buildEmptyCourt(1)], { id: 'a', name: 'A' })
    expect(nextSeatTarget(one, 'c1-t2-p2')).toEqual({ courtNumber: 1, teamPlace: 2, playerIndex: 2, targeted: true })
    expect(nextSeatTarget(one, null)).toEqual({ courtNumber: 1, teamPlace: 1, playerIndex: 2, targeted: false })
    const full = ['b', 'c', 'd'].reduce((acc, id) => seatPlayer(acc, { id, name: id }), one)
    expect(nextSeatTarget(full, null)).toEqual({ courtNumber: 2, teamPlace: 1, playerIndex: 1, targeted: false })
  })
})

describe('getSaveQuestion', () => {
  const base = { week: 3, savedCount: 0, changed: true, seatedCount: 8, courtWarnings: [] as string[] }

  it('asks to replace only when the week had saved rows and the seating changed', () => {
    expect(getSaveQuestion(base)).toBeNull()
    expect(getSaveQuestion({ ...base, savedCount: 20, changed: false })).toBeNull()
    expect(getSaveQuestion({ ...base, savedCount: 20 })).toMatchObject({
      title: 'Week 3 already has results for 20 players. Replace them?',
      confirmLabel: 'Replace Week 3',
      tone: 'danger',
    })
  })

  it('lists incomplete courts, and folds them into the replace question', () => {
    const warnings = ['Court 2 has 3 of 4 players.']
    expect(getSaveQuestion({ ...base, courtWarnings: warnings })).toMatchObject({ title: 'Save Week 3 with incomplete courts?', lines: warnings })
    expect(getSaveQuestion({ ...base, savedCount: 4, courtWarnings: warnings })?.lines).toContain(warnings[0])
  })

  it('asks before saving an empty week', () => {
    expect(getSaveQuestion({ ...base, seatedCount: 0 })?.title).toBe('Mark everyone absent for Week 3?')
  })
})

describe('small helpers', () => {
  it('seat labels and name order', () => {
    expect(seatLabel(3, 1)).toBe('C3 · 1st')
    expect(sortByName([{ name: 'bea' }, { name: 'Ana' }, { name: 'Cy' }]).map((p) => p.name)).toEqual(['Ana', 'bea', 'Cy'])
  })
})
