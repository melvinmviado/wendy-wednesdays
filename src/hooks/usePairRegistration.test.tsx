import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { createDemoPairApi, demoPairNight } from '@/data/pairNightsDemo'
import { PairError, type PairApi } from '@/types/pairs'
import { PENDING_TEAM_ID, usePairRegistration } from './usePairRegistration'

const players = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }))
const ref = (i: number) => ({ id: `p${i}`, name: `Player ${i}` })
const me = ref(1)
const D = '2026-12-23'
const demo = (capacity = 12) =>
  createDemoPairApi({ now: () => new Date(), players: () => players, nights: [demoPairNight(D, capacity)], persist: false })

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
const mount = async (api: PairApi) => {
  const hook = renderHook(() => usePairRegistration(D, { me, api }))
  await flush()
  return hook
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-17T15:00:00Z'))
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
})
afterEach(() => vi.useRealTimers())

describe('usePairRegistration', () => {
  it('loads the roster', async () => {
    const api = demo()
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    const { result } = await mount(api)
    expect(result.current.loading).toBe(false)
    expect(result.current.roster?.teamCount).toBe(1)
    expect(result.current.myTeam).toBeNull()
  })

  it('register shows the team at once, then the real one', async () => {
    const { result } = await mount(demo())
    let done!: Promise<unknown>
    act(() => {
      done = result.current.register(ref(2))
    })
    expect(result.current.myTeam?.teamId).toBe(PENDING_TEAM_ID)
    expect(result.current.roster?.teamCount).toBe(1)
    expect(result.current.busy).toBe(true)
    await act(async () => {
      await done
    })
    await flush()
    expect(result.current.busy).toBe(false)
    expect(result.current.myTeam?.teamId).toMatch(/^demo-team-/)
    expect(result.current.myTeam?.players.map((p) => p.playerId)).toEqual(['p1', 'p2'])
  })

  it('change keeps the team; withdraw frees the spot', async () => {
    const api = demo()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    const { result } = await mount(api)
    const id = result.current.myTeam?.teamId
    await act(async () => {
      expect((await result.current.changePartner(ref(5))).ok).toBe(true)
    })
    await flush()
    expect(result.current.myTeam?.teamId).toBe(id)
    expect(result.current.myTeam?.players.map((p) => p.playerId)).toEqual(['p1', 'p5'])

    await act(async () => {
      expect((await result.current.withdraw()).ok).toBe(true)
    })
    await flush()
    expect(result.current.myTeam).toBeNull()
    expect(result.current.roster?.teamCount).toBe(0)
  })

  it('rolls back and refetches when the last spot went first (FULL)', async () => {
    const api = demo(1)
    const { result } = await mount(api)
    // someone else takes the only spot after our roster was read
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    let res: Awaited<ReturnType<typeof result.current.register>> | undefined
    await act(async () => {
      res = await result.current.register(ref(2))
    })
    await flush()
    expect(res?.ok).toBe(false)
    expect(result.current.actionError?.code).toBe('FULL')
    expect(result.current.actionError?.message).toBe('That was the last spot. Someone just took it.')
    expect(result.current.myTeam).toBeNull()
    expect(result.current.roster?.teams.map((t) => t.players[0].playerId)).toEqual(['p3'])
  })

  it('rolls back when the partner was taken (PARTNER_ON_TEAM)', async () => {
    const api = demo()
    const { result } = await mount(api)
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p3' })
    await act(async () => {
      await result.current.register(ref(2))
    })
    await flush()
    expect(result.current.actionError?.code).toBe('PARTNER_ON_TEAM')
    expect(result.current.myTeam).toBeNull()
    expect(result.current.roster?.teamCount).toBe(1)
  })

  it('rolls back when registration has closed (CLOSED), and refuses a second change mid-flight', async () => {
    const api = demo()
    let release!: () => void
    const closed: PairApi = {
      ...api,
      register: () => new Promise((_, reject) => { release = () => reject(new PairError('CLOSED')) }),
    }
    const { result } = await mount(closed)
    let first!: Promise<unknown>
    act(() => {
      first = result.current.register(ref(2))
    })
    expect(result.current.myTeam?.teamId).toBe(PENDING_TEAM_ID)
    await act(async () => {
      expect((await result.current.register(ref(3))).ok).toBe(false)
    })
    expect(result.current.actionError?.code).toBe('BUSY')
    await act(async () => {
      release()
      await first
    })
    await flush()
    expect(result.current.actionError?.code).toBe('CLOSED')
    expect(result.current.myTeam).toBeNull()
    expect(result.current.roster?.teamCount).toBe(0)
  })

  it('without a player, actions refuse with NO_PLAYER and nothing moves', async () => {
    const api = demo()
    const { result } = renderHook(() => usePairRegistration(D, { me: null, api }))
    await flush()
    await act(async () => {
      expect((await result.current.register(ref(2))).ok).toBe(false)
    })
    expect(result.current.actionError?.code).toBe('NO_PLAYER')
    expect(result.current.roster?.teamCount).toBe(0)
  })
})

describe('usePairRegistration: withdraw with undo', () => {
  const registered = async () => {
    const api = demo()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    const spy = vi.spyOn(api, 'withdraw')
    return { api, spy }
  }

  it('takes the team off at once and tells the server only when the window closes', async () => {
    const { api, spy } = await registered()
    const { result } = await mount(api)
    const settled = vi.fn()
    let res!: ReturnType<typeof result.current.withdrawWithUndo>
    act(() => {
      res = result.current.withdrawWithUndo({ delayMs: 5000, onSettled: settled })
    })
    expect(res.ok).toBe(true)
    expect(result.current.myTeam).toBeNull()
    expect(result.current.roster?.teamCount).toBe(0)
    await act(async () => { await vi.advanceTimersByTimeAsync(4999) })
    expect(spy).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    await flush()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ ok: true }))
    expect((await api.getRoster(D)).teamCount).toBe(0)
  })

  it('undo puts the team back in its place, and the server never hears', async () => {
    const { api, spy } = await registered()
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    const { result } = await mount(api)
    let undo!: () => boolean
    act(() => {
      const res = result.current.withdrawWithUndo({ delayMs: 5000 })
      if (res.ok) undo = res.data.undo
    })
    expect(result.current.roster?.teams).toHaveLength(1)
    act(() => {
      expect(undo()).toBe(true)
    })
    expect(result.current.roster?.teams.map((t) => t.players[0].playerId)).toEqual(['p1', 'p3'])
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(spy).not.toHaveBeenCalled()
    expect(undo()).toBe(false) // only once
  })

  it('a refusal (registration just closed) puts the team back', async () => {
    const { api } = await registered()
    const closed: PairApi = { ...api, withdraw: () => Promise.reject(new PairError('CLOSED')) }
    const { result } = await mount(closed)
    const settled = vi.fn()
    act(() => {
      result.current.withdrawWithUndo({ delayMs: 5000, onSettled: settled })
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    await flush()
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ ok: false }))
    expect(result.current.actionError?.code).toBe('CLOSED')
    expect(result.current.myTeam?.players.map((p) => p.playerId)).toEqual(['p1', 'p2'])
  })

  it('registering again inside the window sends the withdraw first', async () => {
    const { api, spy } = await registered()
    const { result } = await mount(api)
    act(() => {
      result.current.withdrawWithUndo({ delayMs: 5000 })
    })
    await act(async () => {
      expect((await result.current.register(ref(3))).ok).toBe(true)
    })
    await flush()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(result.current.myTeam?.players.map((p) => p.playerId)).toEqual(['p1', 'p3'])
  })

  it('leaving the page inside the window sends the withdraw now', async () => {
    const { api, spy } = await registered()
    const { result, unmount } = await mount(api)
    act(() => {
      result.current.withdrawWithUndo({ delayMs: 5000 })
    })
    unmount()
    await flush()
    expect(spy).toHaveBeenCalledTimes(1)
    expect((await api.getRoster(D)).teamCount).toBe(0)
  })

  it('refuses with NO_TEAM when there is nothing to withdraw', async () => {
    const { result } = await mount(demo())
    act(() => {
      expect(result.current.withdrawWithUndo().ok).toBe(false)
    })
    expect(result.current.actionError?.code).toBe('NO_TEAM')
  })
})
