import { describe, expect, it } from 'vitest'
import { csvCell, resultsCsv, standingsCsv } from './csvExport'
import { timeLeftLabel } from './tonightStatus'

describe('csvCell', () => {
  it('quotes commas, quotes and newlines, and defuses formulas', () => {
    expect(csvCell('Ann')).toBe('Ann')
    expect(csvCell(12)).toBe('12')
    expect(csvCell('Hayes, Jordan')).toBe('"Hayes, Jordan"')
    expect(csvCell('Al "Ace" B')).toBe('"Al ""Ace"" B"')
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('-1')).toBe("'-1")
    expect(csvCell(-1)).toBe('-1') // numbers are left alone
  })
})

describe('standingsCsv / resultsCsv', () => {
  it('ranks like the leaderboard (T for ties) with names and numbers only', () => {
    const csv = standingsCsv([
      { id: 'b', name: 'Bob', totalPoints: 10, weeksPlayed: 2, isClaimed: true, avatarUrl: 'x' },
      { id: 'a', name: 'Ann', totalPoints: 12, weeksPlayed: 3 },
      { id: 'c', name: 'Cy', totalPoints: 10, weeksPlayed: 1 },
    ])
    expect(csv).toBe('Rank,Player,Points,Weeks played\r\n1,Ann,12,3\r\nT2,Bob,10,2\r\nT2,Cy,10,1\r\n')
  })

  it('lists results by week, court and place', () => {
    const row = (weekNumber: number, courtNumber: number, finishOrder: number, playerName: string, points: number) =>
      ({ playerId: playerName, weekNumber, courtNumber, finishOrder, playerName, points })
    const csv = resultsCsv([row(2, 1, 1, 'Ann', 8), row(1, 2, 2, 'Bob', 1), row(1, 1, 2, 'Cy', 3)])
    expect(csv.split('\r\n')).toEqual(['Week,Court,Place,Player,Points', '1,1,2,Cy,3', '1,2,2,Bob,1', '2,1,1,Ann,8', ''])
  })
})

describe('timeLeftLabel', () => {
  it('reads in minutes, hours or days', () => {
    expect(timeLeftLabel(30_000)).toBe('1 min')
    expect(timeLeftLabel(40 * 60_000)).toBe('40 min')
    expect(timeLeftLabel(5 * 3_600_000)).toBe('5 h')
    expect(timeLeftLabel(5 * 3_600_000 + 10 * 60_000)).toBe('5 h 10 min')
    expect(timeLeftLabel(51 * 3_600_000)).toBe('2 d 3 h')
    expect(timeLeftLabel(48 * 3_600_000)).toBe('2 d')
  })
})
