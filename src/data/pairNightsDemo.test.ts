import { beforeEach, describe, expect, it } from 'vitest'
import { PairError } from '@/types/pairs'
import { createDemoPairApi, demoPairNight, PAIRS_DEMO_STORAGE_KEY, type DemoPairOptions } from './pairNightsDemo'

const players = [
  ...Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` })),
  { id: 'gone', name: 'Archived', archivedAt: '2026-12-01T00:00:00Z' },
]
const D = '2026-12-23'
let clock = new Date('2026-12-17T15:00:00Z')
const make = (extra: DemoPairOptions = {}) =>
  createDemoPairApi({ now: () => clock, players: () => players, nights: [demoPairNight(D, 2), demoPairNight('2026-12-30')], persist: false, ...extra })

const code = async (p: Promise<unknown>) => {
  try {
    await p
    return null
  } catch (e) {
    return e instanceof PairError ? e.code : 'not a PairError'
  }
}

beforeEach(() => {
  clock = new Date('2026-12-17T15:00:00Z')
  localStorage.clear()
})

describe('demo pair API', () => {
  it('lists the nights with team counts', async () => {
    const api = make()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    const { nights } = await api.getNights()
    expect(nights.map((n) => [n.sessionDate, n.teamCount])).toEqual([[D, 1], ['2026-12-30', 0]])
  })

  it('registers both players, registrant first, and marks the team as mine for either member', async () => {
    const api = make()
    const r = await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    expect(r.players.map((p) => [p.playerId, p.slot])).toEqual([['p1', 1], ['p2', 2]])
    expect((await api.getRoster(D, 'p2')).myTeamId).toBe(r.teamId)
    expect((await api.getRoster(D, 'p3')).myTeamId).toBeNull()
  })

  it('enforces capacity', async () => {
    const api = make()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    expect(await code(api.register({ sessionDate: D, partnerId: 'p6', asPlayerId: 'p5' }))).toBe('FULL')
  })

  it('never puts a player on two teams the same night', async () => {
    const api = make()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    expect(await code(api.register({ sessionDate: D, partnerId: 'p3', asPlayerId: 'p1' }))).toBe('ALREADY_ON_TEAM')
    expect(await code(api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p3' }))).toBe('PARTNER_ON_TEAM')
    // a different night is fine
    await api.register({ sessionDate: '2026-12-30', partnerId: 'p2', asPlayerId: 'p1' })
  })

  it('checks the partner and the player', async () => {
    const api = make()
    expect(await code(api.register({ sessionDate: D, partnerId: 'p1', asPlayerId: 'p1' }))).toBe('SELF_PARTNER')
    expect(await code(api.register({ sessionDate: D, partnerId: 'gone', asPlayerId: 'p1' }))).toBe('PARTNER_UNAVAILABLE')
    expect(await code(api.register({ sessionDate: D, partnerId: 'nobody', asPlayerId: 'p1' }))).toBe('PARTNER_UNAVAILABLE')
    expect(await code(api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: null }))).toBe('NO_PLAYER')
    expect(await code(api.register({ sessionDate: '2027-01-06', partnerId: 'p2', asPlayerId: 'p1' }))).toBe('NOT_PAIR_NIGHT')
  })

  it('editing keeps the team and its place in the list', async () => {
    const api = make()
    const first = await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    const changed = await api.changePartner({ sessionDate: D, partnerId: 'p5', asPlayerId: 'p1' })
    expect(changed.teamId).toBe(first.teamId)
    const roster = await api.getRoster(D, 'p1')
    expect(roster.teams[0].teamId).toBe(first.teamId)
    expect(roster.teams[0].players.map((p) => p.playerId)).toEqual(['p1', 'p5'])
    expect(await code(api.changePartner({ sessionDate: D, partnerId: 'p3', asPlayerId: 'p1' }))).toBe('PARTNER_ON_TEAM')
    expect(await code(api.changePartner({ sessionDate: D, partnerId: 'p7', asPlayerId: 'p8' }))).toBe('NO_TEAM')
  })

  it('withdraw frees the spot and is idempotent', async () => {
    const api = make()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    expect(await api.withdraw({ sessionDate: D, asPlayerId: 'p2' })).toMatchObject({ withdrawn: true, teamCount: 0 })
    expect(await api.withdraw({ sessionDate: D, asPlayerId: 'p2' })).toEqual({ teamId: null, withdrawn: false, teamCount: 0 })
  })

  it('refuses every change after the cutoff (Tue 8 PM Toronto)', async () => {
    const api = make()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    clock = new Date('2026-12-23T01:00:00Z')
    expect(await code(api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' }))).toBe('CLOSED')
    expect(await code(api.changePartner({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p1' }))).toBe('CLOSED')
    expect(await code(api.withdraw({ sessionDate: D, asPlayerId: 'p1' }))).toBe('CLOSED')
  })

  it('keeps teams across reloads when persisting', async () => {
    const opts = { persist: true }
    await make(opts).register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    expect(localStorage.getItem(PAIRS_DEMO_STORAGE_KEY)).toContain('p2')
    const again = make(opts)
    expect((await again.getRoster(D)).teamCount).toBe(1)
    await again.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    expect((await again.getRoster(D)).teams.map((t) => t.players[0].playerId)).toEqual(['p1', 'p3'])
  })
})

describe('demo pair API: admin', () => {
  it('adds a team for any two players, even after the cutoff, and the player sees it as theirs', async () => {
    const api = make()
    clock = new Date('2026-12-23T02:00:00Z') // past Tue 8 PM: players are locked out
    const team = await api.adminRegister({ sessionDate: D, player1Id: 'p1', player2Id: 'p2' })
    expect(team.players.map((p) => p.playerId)).toEqual(['p1', 'p2'])
    expect((await api.getRoster(D, 'p2')).myTeamId).toBe(team.teamId)
  })

  it('refuses the same player twice, archived players, a second team, and over capacity', async () => {
    const api = make()
    expect(await code(api.adminRegister({ sessionDate: D, player1Id: 'p1', player2Id: 'p1' }))).toBe('SELF_PARTNER')
    expect(await code(api.adminRegister({ sessionDate: D, player1Id: 'gone', player2Id: 'p1' }))).toBe('PARTNER_UNAVAILABLE')
    expect(await code(api.adminRegister({ sessionDate: D, player1Id: 'p1', player2Id: 'gone' }))).toBe('PARTNER_UNAVAILABLE')
    expect(await code(api.adminRegister({ sessionDate: '2027-01-06', player1Id: 'p1', player2Id: 'p2' }))).toBe('NOT_PAIR_NIGHT')
    await api.adminRegister({ sessionDate: D, player1Id: 'p1', player2Id: 'p2' })
    expect(await code(api.adminRegister({ sessionDate: D, player1Id: 'p2', player2Id: 'p3' }))).toBe('ALREADY_ON_TEAM')
    expect(await code(api.adminRegister({ sessionDate: D, player1Id: 'p3', player2Id: 'p1' }))).toBe('PARTNER_ON_TEAM')
    await api.adminRegister({ sessionDate: D, player1Id: 'p3', player2Id: 'p4' })
    expect(await code(api.adminRegister({ sessionDate: D, player1Id: 'p5', player2Id: 'p6' }))).toBe('FULL')
  })

  it('removes a team, idempotently', async () => {
    const api = make()
    const { teamId } = await api.adminRegister({ sessionDate: D, player1Id: 'p1', player2Id: 'p2' })
    clock = new Date('2026-12-23T02:00:00Z')
    expect(await api.adminWithdraw({ teamId })).toEqual({ teamId, withdrawn: true, teamCount: 0 })
    expect(await api.adminWithdraw({ teamId })).toEqual({ teamId, withdrawn: false, teamCount: null })
  })

  it('saves nights: adds one, edits one, and never strands a team', async () => {
    const api = make()
    const jan6 = demoPairNight('2027-01-06', 6)
    await api.saveNight(jan6, { isNew: true })
    expect((await api.getNights()).nights.map((n) => n.sessionDate)).toEqual([D, '2026-12-30', '2027-01-06'])
    expect(await code(api.saveNight(jan6, { isNew: true }))).toBe('NIGHT_EXISTS')
    expect(await code(api.saveNight(demoPairNight('2027-01-13'), { isNew: false }))).toBe('FORBIDDEN')
    expect(await code(api.saveNight({ ...jan6, capacity: 0 }, { isNew: false }))).toBe('INVALID')

    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    expect(await code(api.saveNight({ ...demoPairNight(D), capacity: 1 }, { isNew: false }))).toBe('TEAMS_REGISTERED')
    expect(await code(api.saveNight({ ...demoPairNight(D), format: 'individual' }, { isNew: false }))).toBe('TEAMS_REGISTERED')
    await api.saveNight({ ...demoPairNight(D), capacity: 3 }, { isNew: false })
    expect((await api.getNights()).nights[0]).toMatchObject({ sessionDate: D, capacity: 3, teamCount: 2 })
  })

  it('keeps edited nights across reloads when persisting', async () => {
    const api = createDemoPairApi({ now: () => clock, players: () => players, persist: true })
    await api.saveNight({ ...demoPairNight('2026-12-30'), capacity: 8 }, { isNew: false })
    const again = createDemoPairApi({ now: () => clock, players: () => players, persist: true })
    const n = (await again.getNights()).nights.find((x) => x.sessionDate === '2026-12-30')
    expect(n?.capacity).toBe(8)
    expect(n?.eventStartAt).toEqual(demoPairNight('2026-12-30').eventStartAt)
  })
})
