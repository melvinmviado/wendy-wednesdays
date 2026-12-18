import { describe, expect, it } from 'vitest'
import { findNamesake, playerNameKey, tidyPlayerName } from './playerNameMatch'

const p = (id: string, name: string) => ({ id, name, weeksPlayed: 0, totalPoints: 0 })

describe('playerNameMatch', () => {
  it('tidies spaces and ignores case', () => {
    expect(tidyPlayerName('  Jordan   Hayes ')).toBe('Jordan Hayes')
    expect(playerNameKey(' JORDAN  hayes')).toBe('jordan hayes')
  })

  it('finds a namesake other than the excluded id, never for a blank name', () => {
    const list = [p('1', 'Jordan Hayes'), p('2', 'Ann')]
    expect(findNamesake('jordan  hayes', list)?.id).toBe('1')
    expect(findNamesake('Jordan Hayes', list, '1')).toBeUndefined()
    expect(findNamesake('   ', list)).toBeUndefined()
  })
})
