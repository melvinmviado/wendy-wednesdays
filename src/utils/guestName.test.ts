import { describe, expect, it } from 'vitest'
import { checkNewGuestName, cleanGuestName, GUEST_NAME_MAX, guestNameLength, validateGuestName } from './guestName'

const players = [{ id: 'p1', name: 'Wendy Mitchell' }]
const guests = [{ id: 'g1', name: 'Jon Smith' }, { id: 'g2', name: 'Riley Park' }]
const check = (name: string, selfId = 'g1') => validateGuestName(name, players, guests, selfId)

describe('cleanGuestName', () => {
  it('trims and collapses whitespace', () => expect(cleanGuestName('  Jon   Smith ')).toBe('Jon Smith'))
})

describe('validateGuestName', () => {
  it('accepts a normal name, and keeping or re-casing your own', () => {
    expect(check('John Smith')).toBeNull()
    expect(check('Jon Smith')).toBeNull()
    expect(check('JON SMITH')).toBeNull()
  })
  it('rejects empty and whitespace-only names', () => {
    expect(check('')).toBe('Enter a name.')
    expect(check('   ')).toBe('Enter a name.')
  })
  it('enforces 2 to 40 characters after cleaning', () => {
    expect(check('J')).toMatch(/at least 2/)
    expect(check('x'.repeat(GUEST_NAME_MAX))).toBeNull()
    expect(check('x'.repeat(GUEST_NAME_MAX + 1))).toMatch(/40/)
    expect(check(`  ${'x'.repeat(GUEST_NAME_MAX)}  `)).toBeNull()
  })
  it('rejects control characters', () => expect(check('Jo\u0007n')).toMatch(/special/))
  it('rejects an active player name, ignoring case and spacing', () => {
    expect(check('wendy   mitchell')).toBe('"Wendy Mitchell" is already a player.')
  })
  it('rejects another guest name, ignoring case and spacing', () => {
    expect(check(' riley  PARK ')).toMatch(/Another guest/)
  })
})

describe('checkNewGuestName (mirrors set_rsvp: RV004, RV005)', () => {
  it('accepts a fresh name and leaves duplicate guests to the server', () => {
    expect(checkNewGuestName('Jordan', players)).toBeNull()
    expect(checkNewGuestName('Jon Smith', players)).toBeNull()
  })
  it('refuses 1 or 41+ characters after cleaning, and control characters', () => {
    expect(checkNewGuestName(' J ', players)?.message).toBe('Use 2 to 40 characters for your name.')
    expect(checkNewGuestName('x'.repeat(41), players)?.message).toMatch(/2 to 40/)
    expect(checkNewGuestName('Jo\u0007n', players)?.message).toMatch(/2 to 40/)
  })
  it('names the matching player so the picker can offer them', () => {
    expect(checkNewGuestName(' wendy  MITCHELL', players)).toEqual({
      message: 'That name is already a player. Did you mean Wendy Mitchell?',
      player: players[0],
    })
  })
})

describe('guest name length counts code points, like char_length (RV-P-03)', () => {
  const name39 = 'Jo ' + 'a'.repeat(35) + '🏓' // 39 code points, 40 UTF-16 units
  it('accepts a 39-character name that ends in an emoji', () => {
    expect(guestNameLength(name39)).toEqual({ low: 39, high: 39 })
    expect(checkNewGuestName(name39, [])).toBeNull()
    expect(validateGuestName(name39, [], [], 'g1')).toBeNull()
  })
  it('still refuses 41 code points and a single emoji', () => {
    expect(checkNewGuestName(name39 + 'xy', [])).not.toBeNull()
    expect(checkNewGuestName('🏓', [])).not.toBeNull()
  })
  it('refuses only when every reading of the whitespace agrees', () => {
    const nbsp = 'a  b' // 3 or 4 characters depending on the database locale
    expect(guestNameLength(nbsp)).toEqual({ low: 3, high: 4 })
    const edge = 'a'.repeat(39) + '  b' // 41 under one reading, 42 under the other
    expect(checkNewGuestName(edge, [])).not.toBeNull()
    const either = 'a'.repeat(38) + '  b' // 40 or 41: the server decides
    expect(checkNewGuestName(either, [])).toBeNull()
  })
})
