import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { PlayerScore, Result } from '../types/leaderboard'
import { usePlayerAdmin } from './usePlayerAdmin'

// Each data call waits until the test answers it, so two actions can overlap.
const calls = vi.hoisted(() => ({ pending: new Map<string, (r: Result<PlayerScore>) => void>() }))
const wait = (key: string) => new Promise<Result<PlayerScore>>((resolve) => calls.pending.set(key, resolve))

vi.mock('../data/players', () => ({
  fetchPlayers: () => Promise.resolve({ ok: true, data: [] }),
  renamePlayer: (id: string) => wait(`rename:${id}`),
  archivePlayer: (id: string) => wait(`archive:${id}`),
  restorePlayer: (id: string) => wait(`restore:${id}`),
  deletePlayer: (id: string) => wait(`delete:${id}`),
}))

const p = (id: string, name = `Player ${id}`): PlayerScore => ({ id, name, weeksPlayed: 0, totalPoints: 0 })
const refused: Result<PlayerScore> = { ok: false, error: { code: 'UNKNOWN', message: 'nope' } }

function setup(initial: PlayerScore[]) {
  const toast = { push: vi.fn() }
  const hook = renderHook(() => {
    const [players, setPlayers] = useState(initial)
    const admin = usePlayerAdmin({ enabled: true, players, setPlayers, toast, refresh: () => {} })
    return { players, setPlayers, admin }
  })
  return { ...hook, toast }
}
const names = (list: PlayerScore[]) => list.map((x) => x.name)

beforeEach(() => calls.pending.clear())

describe('usePlayerAdmin optimistic rollback', () => {
  it('a failed action undoes only its own player, keeping an action that succeeded meanwhile', async () => {
    const { result } = setup([p('1', 'Ann'), p('2', 'Bob'), p('3', 'Cy')])
    await act(async () => {})

    let rename!: Promise<Result<PlayerScore>>
    let archive!: Promise<Result<unknown>>
    act(() => { rename = result.current.admin.rename(p('1', 'Ann'), 'Annie') })
    act(() => { archive = result.current.admin.archive(p('2', 'Bob')) })
    expect(names(result.current.players)).toEqual(['Annie', 'Cy'])

    // B (archive Bob) succeeds first, then A (rename Ann) is refused
    await act(async () => { calls.pending.get('archive:2')!({ ok: true, data: { ...p('2', 'Bob'), archivedAt: 'x' } }); await archive })
    await act(async () => { calls.pending.get('rename:1')!(refused); await rename })

    expect(names(result.current.players)).toEqual(['Ann', 'Cy']) // Ann's name back, Bob stays archived
    expect(names(result.current.admin.archived)).toEqual(['Bob'])
  })

  it('a refused archive puts the player back where they were', async () => {
    const { result } = setup([p('1'), p('2'), p('3')])
    await act(async () => {})
    let archive!: Promise<Result<unknown>>
    act(() => { archive = result.current.admin.archive(p('2')) })
    await act(async () => { calls.pending.get('archive:2')!(refused); await archive })
    expect(result.current.players.map((x) => x.id)).toEqual(['1', '2', '3'])
    expect(result.current.admin.archived).toEqual([])
  })

  it('a refresh that lands during an action is not overwritten by the rollback', async () => {
    const { result } = setup([p('1', 'Ann'), p('2', 'Bob')])
    await act(async () => {})
    let rename!: Promise<Result<PlayerScore>>
    act(() => { rename = result.current.admin.rename(p('1', 'Ann'), 'Annie') })
    act(() => result.current.setPlayers((list) => [...list, p('9', 'New from server')]))
    await act(async () => { calls.pending.get('rename:1')!(refused); await rename })
    expect(names(result.current.players)).toEqual(['Ann', 'Bob', 'New from server'])
  })
})

describe('usePlayerAdmin archive and restore messages', () => {
  it('archive returns the result, toasts success with an Undo that restores, and never toasts a failure', async () => {
    const { result, toast } = setup([p('1', 'Ann'), p('2', 'Bob')])
    await act(async () => {})

    let archive!: Promise<Result<unknown>>
    act(() => { archive = result.current.admin.archive(p('2', 'Bob')) })
    await act(async () => { calls.pending.get('archive:2')!({ ok: true, data: { ...p('2', 'Bob'), archivedAt: 'x' } }); await archive })
    await expect(archive).resolves.toMatchObject({ ok: true })
    const [kind, message, options] = toast.push.mock.calls.at(-1)!
    expect([kind, message, options.action.label]).toEqual(['success', 'Bob archived.', 'Undo'])

    act(() => { options.action.onClick() })
    expect(names(result.current.players)).toEqual(['Ann', 'Bob'])
    await act(async () => { calls.pending.get('restore:2')!({ ok: true, data: p('2', 'Bob') }) })
    expect(toast.push).toHaveBeenLastCalledWith('success', 'Bob restored.')

    toast.push.mockClear()
    act(() => { archive = result.current.admin.archive(p('1', 'Ann')) })
    await act(async () => { calls.pending.get('archive:1')!(refused); await archive })
    await expect(archive).resolves.toMatchObject({ ok: false, error: { message: 'nope' } })
    expect(toast.push).not.toHaveBeenCalled() // the dialog shows it inline
  })

  it('a restore refused for a name clash names the active player', async () => {
    const { result, toast } = setup([p('1', 'Jordan Hayes')])
    await act(async () => {})
    let restore!: Promise<boolean>
    act(() => { restore = result.current.admin.restore({ ...p('9', 'jordan  hayes'), archivedAt: 'x' }) })
    await act(async () => {
      calls.pending.get('restore:9')!({ ok: false, error: { code: 'DUPLICATE_NAME', message: 'Another active player already has that name.' } })
      await restore
    })
    expect(toast.push).toHaveBeenLastCalledWith('error', expect.stringContaining('the active player Jordan Hayes has that name'))
  })
})
