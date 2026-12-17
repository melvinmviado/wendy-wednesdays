import { describe, expect, it } from 'vitest'
import { PairError } from '@/types/pairs'
import { adminPairMessage, toNightSaveError, toPairError } from './pairErrors'

describe('toPairError', () => {
  it.each([
    ['PR001', 'CLOSED'],
    ['PR002', 'NOT_OPEN_YET'],
    ['PR003', 'FULL'],
    ['PR004', 'ALREADY_ON_TEAM'],
    ['PR005', 'SELF_PARTNER'],
    ['PR006', 'PARTNER_UNAVAILABLE'],
    ['PR007', 'NO_PLAYER'],
    ['PR008', 'NOT_PAIR_NIGHT'],
    ['PR009', 'NO_TEAM'],
    ['PR010', 'PARTNER_ON_TEAM'],
    ['PR011', 'TEAMS_REGISTERED'],
    ['23505', 'PARTNER_ON_TEAM'],
    ['42501', 'FORBIDDEN'],
    ['PGRST202', 'UNAVAILABLE'],
    ['42883', 'UNAVAILABLE'],
    ['42P01', 'UNAVAILABLE'],
  ])('maps %s to %s', (sqlstate, code) => {
    expect(toPairError({ code: sqlstate, message: 'raw' }).code).toBe(code)
  })

  it('says the last spot went when the night fills up', () => {
    expect(toPairError({ code: 'PR003' }).message).toBe('That was the last spot. Someone just took it.')
  })

  it('treats fetch failures as network errors', () => {
    expect(toPairError(new TypeError('Failed to fetch')).code).toBe('NETWORK')
    expect(toPairError({ message: 'NetworkError when attempting to fetch resource.' }).code).toBe('NETWORK')
  })

  it('never shows the raw database message, and passes PairErrors through', () => {
    expect(toPairError({ code: 'XX000', message: 'internal detail' }).message).not.toMatch(/internal/)
    const e = new PairError('BUSY')
    expect(toPairError(e)).toBe(e)
    expect(toPairError(null).code).toBe('UNKNOWN')
  })
})

describe('toNightSaveError', () => {
  it('reads a unique violation as the date being taken, and checks as bad input', () => {
    expect(toNightSaveError({ code: '23505', message: 'duplicate key' }).code).toBe('NIGHT_EXISTS')
    expect(toNightSaveError({ code: '23514', message: 'event_nights_capacity' }).code).toBe('INVALID')
    expect(toNightSaveError({ code: '23514', message: 'event_nights_capacity' }).message).not.toMatch(/event_nights/)
  })

  it("keeps the trigger's own wording for a wrong date or zone", () => {
    const e = toNightSaveError({ code: '22023', message: 'The event must start on its own date (2026-12-23) in America/Toronto' })
    expect(e.code).toBe('INVALID')
    expect(e.message).toBe('The event must start on its own date (2026-12-23) in America/Toronto.')
  })

  it('falls back to the pairing codes', () => {
    expect(toNightSaveError({ code: 'PR011' }).code).toBe('TEAMS_REGISTERED')
    expect(toNightSaveError({ code: '42501' }).code).toBe('FORBIDDEN')
  })
})

describe('adminPairMessage', () => {
  it('names the players instead of "you" and "your partner"', () => {
    expect(adminPairMessage(toPairError({ code: 'PR004' }))).toBe('Player 1 is already on a team that night.')
    expect(adminPairMessage(toPairError({ code: 'PR010' }))).toBe('Player 2 is already on a team that night.')
    expect(adminPairMessage(toPairError({ code: 'PGRST202' }))).toMatch(/pair_nights_admin migration/)
  })

  it('keeps the usual message otherwise', () => {
    expect(adminPairMessage(new PairError('NETWORK'))).toBe(new PairError('NETWORK').message)
  })
})
