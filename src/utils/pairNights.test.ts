import { describe, expect, it } from 'vitest'
import { demoPairNight } from '@/data/pairNightsDemo'
import type { PairNight, PairTeam } from '@/types/pairs'
import {
  addDays,
  breakStarted,
  defaultPairNight,
  getHolidayBreak,
  getNonCountingNightsNear,
  getPartnerOptions,
  getVisiblePairNights,
  listDates,
  registrationWindow,
  teamName,
  teamSpotsLeft,
  weekdayDate,
} from './pairNights'

const night = (date: string, extra: Partial<PairNight> = {}): PairNight => ({ ...demoPairNight(date), teamCount: 0, ...extra })
const dec23 = night('2026-12-23')
const dec30 = night('2026-12-30')
const both = [dec30, dec23] // out of order on purpose

describe('getVisiblePairNights', () => {
  it('shows both nights before the break, in date order', () => {
    expect(getVisiblePairNights(both, new Date('2026-12-17T15:00:00Z')).map((n) => n.sessionDate)).toEqual(['2026-12-23', '2026-12-30'])
  })

  it('drops Dec 23 once it ends at 10 PM Toronto (03:00 UTC), keeps Dec 30', () => {
    expect(getVisiblePairNights(both, new Date('2026-12-24T02:59:00Z')).map((n) => n.sessionDate)).toHaveLength(2)
    expect(getVisiblePairNights(both, new Date('2026-12-24T03:00:00Z')).map((n) => n.sessionDate)).toEqual(['2026-12-30'])
  })

  it('is empty from 10 PM Toronto on Dec 30, whatever zone the viewer is in', () => {
    // 2026-12-31 03:00 UTC is 10 PM Dec 30 in Toronto, and already Dec 31 midday in Tokyo
    expect(getVisiblePairNights(both, new Date('2026-12-31T02:59:59Z'))).toHaveLength(1)
    expect(getVisiblePairNights(both, new Date('2026-12-31T03:00:00Z'))).toEqual([])
  })

  it('hides a night until its registration opens, and ignores individual nights', () => {
    const later = night('2027-01-13', { registrationOpenAt: new Date('2027-01-01T00:00:00Z') })
    const plain = night('2027-01-20', { format: 'individual' })
    expect(getVisiblePairNights([later, plain], new Date('2026-12-31T12:00:00Z'))).toEqual([])
    expect(getVisiblePairNights([later, plain], new Date('2027-01-01T00:00:00Z'))).toEqual([later])
  })
})

describe('defaultPairNight', () => {
  it('picks the earliest night that has not ended', () => {
    expect(defaultPairNight(both, new Date('2026-12-20T00:00:00Z'))?.sessionDate).toBe('2026-12-23')
    expect(defaultPairNight(both, new Date('2026-12-24T03:00:00Z'))?.sessionDate).toBe('2026-12-30')
    expect(defaultPairNight(both, new Date('2027-01-01T00:00:00Z'))).toBeNull()
  })
})

describe('breakStarted (RV-P-07)', () => {
  const hb = { dates: ['2026-12-23', '2026-12-30'], resumesOn: '2027-01-06', allFixedPairs: true }
  it('is false while the banner is only announcing the break, true from its first night', () => {
    expect(breakStarted(hb, '2026-12-18')).toBe(false)
    expect(breakStarted(hb, '2026-12-23')).toBe(true)
    expect(breakStarted(hb, '2026-12-31')).toBe(true)
    expect(breakStarted(null, '2026-12-23')).toBe(false)
  })
})

describe('getHolidayBreak', () => {
  it('groups the two nights and resumes on Jan 6 2027', () => {
    expect(getHolidayBreak(both, new Date('2026-12-17T15:00:00Z'))).toEqual({
      dates: ['2026-12-23', '2026-12-30'],
      resumesOn: '2027-01-06',
      allFixedPairs: true,
    })
  })

  it('appears 14 days before the first night and goes at 10 PM Toronto on Dec 30', () => {
    const firstStart = dec23.eventStartAt.getTime()
    expect(getHolidayBreak(both, new Date(firstStart - 14 * 86_400_000 - 1))).toBeNull()
    expect(getHolidayBreak(both, new Date(firstStart - 14 * 86_400_000))).not.toBeNull()
    expect(getHolidayBreak(both, new Date('2026-12-31T02:59:00Z'))).not.toBeNull()
    expect(getHolidayBreak(both, new Date('2026-12-31T03:00:00Z'))).toBeNull()
  })

  it('treats nights more than a week apart as separate breaks, and ignores counting nights', () => {
    const spring = night('2027-03-31')
    const regular = night('2027-01-06', { countsForLeaderboard: true })
    const now = new Date('2027-03-20T12:00:00Z')
    expect(getHolidayBreak([...both, regular, spring], now)).toEqual({ dates: ['2027-03-31'], resumesOn: '2027-04-07', allFixedPairs: true })
  })

  it('notices a no-points night that takes individual RSVPs', () => {
    const plain = night('2027-03-31', { format: 'individual' })
    expect(getHolidayBreak([plain], new Date('2027-03-20T12:00:00Z'))?.allFixedPairs).toBe(false)
  })
})

describe('getNonCountingNightsNear', () => {
  it('flags Dec 23 to the admin the week around it, and Dec 30 the week after', () => {
    // Thu Dec 17 morning: Dec 16's results may still be going in, so no notice yet
    expect(getNonCountingNightsNear(both, new Date('2026-12-17T12:00:00Z'))).toEqual([])
    expect(getNonCountingNightsNear(both, new Date('2026-12-19T12:00:00Z')).map((n) => n.sessionDate)).toEqual(['2026-12-23'])
    expect(getNonCountingNightsNear(both, new Date('2026-12-25T12:00:00Z')).map((n) => n.sessionDate)).toEqual(['2026-12-23', '2026-12-30'])
    expect(getNonCountingNightsNear(both, new Date('2027-01-06T12:00:00Z'))).toEqual([])
  })
})

describe('registrationWindow', () => {
  it('is open until Tue 8 PM Toronto, then closed', () => {
    expect(registrationWindow(dec23, new Date('2026-12-23T00:59:59Z'))).toBe('open')
    expect(registrationWindow(dec23, new Date('2026-12-23T01:00:00Z'))).toBe('closed')
  })

  it('is not open before the open time', () => {
    const n = night('2026-12-23', { registrationOpenAt: new Date('2026-12-20T00:00:00Z') })
    expect(registrationWindow(n, new Date('2026-12-19T00:00:00Z'))).toBe('not_open')
  })
})

describe('small helpers', () => {
  it('counts spots left at 0, 1 and over capacity', () => {
    expect(teamSpotsLeft(12, 12)).toBe(0)
    expect(teamSpotsLeft(12, 11)).toBe(1)
    expect(teamSpotsLeft(12, 14)).toBe(0)
  })

  it('names a team registrant first', () => {
    expect(teamName([{ name: 'Ben', slot: 2 }, { name: 'Ada', slot: 1 }])).toBe('Ada & Ben')
  })

  it('formats dates', () => {
    expect(addDays('2026-12-30', 7)).toBe('2027-01-06')
    expect(listDates(['2026-12-23', '2026-12-30'])).toBe('Dec 23 & Dec 30')
    expect(listDates(['2026-12-23'])).toBe('Dec 23')
    expect(weekdayDate('2026-12-23')).toBe('Wed, Dec 23')
  })
})

describe('getPartnerOptions', () => {
  const players = [
    { id: 'c', name: 'Cara' },
    { id: 'a', name: 'Ada' },
    { id: 'b', name: 'Ben' },
    { id: 'z', name: 'Zed', archivedAt: '2026-12-01T00:00:00Z' },
    { id: 'd', name: 'Dan' },
  ]
  const teams: PairTeam[] = [
    { teamId: 't1', createdAt: '', players: [{ playerId: 'c', name: 'Cara', avatarUrl: null, slot: 1 }, { playerId: 'd', name: 'Dan', avatarUrl: null, slot: 2 }] },
    { teamId: 'mine', createdAt: '', players: [{ playerId: 'a', name: 'Ada', avatarUrl: null, slot: 1 }, { playerId: 'b', name: 'Ben', avatarUrl: null, slot: 2 }] },
  ]

  it('leaves out yourself and archived players, sorts by name, marks taken players', () => {
    expect(getPartnerOptions(players, teams, 'a')).toEqual([
      { id: 'b', name: 'Ben', taken: true },
      { id: 'c', name: 'Cara', taken: true },
      { id: 'd', name: 'Dan', taken: true },
    ])
  })

  it('keeps your current partner pickable while editing your own team', () => {
    expect(getPartnerOptions(players, teams, 'a', 'mine').find((o) => o.id === 'b')?.taken).toBe(false)
  })
})
