import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { PlayerScore } from '../types/leaderboard'
import type { ConfirmOptions } from '../components/ui/useConfirm'
import type { ToastApi } from './useToasts'
import { readDraft } from '../utils/weekDraft'
import { useWeeklyEntry } from './useWeeklyEntry'

type Row = { player_id: string; attended: boolean; court_number: number | null; finish_order: number | null; points: number }
type LoadResult = { data: Row[] | null; error: { message: string } | null }
type Recorded = { weekNumber: number; attendeeCount: number; playedOn: string | null }

// A scripted stand-in for the Supabase client: each week load and each insert is answered by the test.
const db = vi.hoisted(() => ({
  load: (_week: number): Promise<LoadResult> => Promise.resolve({ data: [], error: null }),
  insert: (): Promise<{ data: unknown; error: unknown }> => Promise.resolve({ data: null, error: null }),
  upserts: [] as Array<Array<{ player_id: string; week_number: number; attended: boolean }>>,
  recorded: (): Promise<Recorded[]> => Promise.resolve([]),
  metaWrites: [] as Array<{ week: number; fields: Record<string, unknown> }>,
}))

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: () => ({
      select: () => ({ eq: (_col: string, week: number) => db.load(week) }),
      upsert: (rows: (typeof db.upserts)[number]) => {
        db.upserts.push(rows)
        return Promise.resolve({ error: null })
      },
      insert: () => ({ select: () => ({ single: () => db.insert() }) }),
    }),
  },
}))

vi.mock('../data/weeklyResults', () => ({
  fetchWeeklyResults: () => db.recorded(),
  saveWeekMeta: (week: number, fields: Record<string, unknown>) => {
    db.metaWrites.push({ week, fields })
    return Promise.resolve()
  },
}))

const roster: PlayerScore[] = Array.from({ length: 6 }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, weeksPlayed: 0, totalPoints: 0 }))
const seated = (ids: string[]): Row[] =>
  ids.map((id, i) => ({ player_id: id, attended: true, court_number: 1, finish_order: i < 2 ? 1 : 2, points: i < 2 ? 2 : 1 }))
const NOW = new Date('2026-12-17T15:00:00Z') // a Thursday; the latest Wednesday is Dec 16

/** A promise the test resolves by hand, to hold a load in flight. */
function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

let confirm: ReturnType<typeof vi.fn<(o: ConfirmOptions) => Promise<boolean>>>
const setup = (toast?: ToastApi['push'], initialWeek: number | null = null) => {
  const onLeaderboardUpdated = vi.fn()
  const onAddNewPlayerToRoster = vi.fn()
  const hook = renderHook(() =>
    useWeeklyEntry({ roster, onLeaderboardUpdated, onAddNewPlayerToRoster, confirm, toast, now: () => NOW, initialWeek }),
  )
  return { ...hook, onLeaderboardUpdated, onAddNewPlayerToRoster }
}
type Hook = ReturnType<typeof setup>['result']
const seatedIds = (r: Hook) => [...r.current.attendedPlayerIds].sort()
const submit = { preventDefault() {} } as React.FormEvent
const titles = () => confirm.mock.calls.map(([o]) => o.title)
const loaded = async (r: Hook, count: number) => waitFor(() => expect(r.current.loadingWeek ? -1 : r.current.attendedCount).toBe(count))

beforeEach(() => {
  localStorage.clear()
  db.upserts = []
  db.metaWrites = []
  db.recorded = () => Promise.resolve([])
  db.load = (week) => Promise.resolve({ data: week === 1 ? seated(['p1', 'p2', 'p3', 'p4']) : [], error: null })
  db.insert = () => Promise.resolve({ data: null, error: null })
  confirm = vi.fn((_o: ConfirmOptions) => Promise.resolve(true))
})
afterEach(() => vi.restoreAllMocks())

describe('useWeeklyEntry', () => {
  it('loads the saved seating for the active week', async () => {
    const { result } = setup()
    await waitFor(() => expect(seatedIds(result)).toEqual(['p1', 'p2', 'p3', 'p4']))
    expect(result.current.isDirty).toBe(false)
    expect(result.current.loadFailed).toBe(false)
  })

  it('opens on the first week with no saved results, and on Week 8 when all are recorded', async () => {
    db.recorded = () => Promise.resolve([1, 2, 4].map((w) => ({ weekNumber: w, attendeeCount: 8, playedOn: null })))
    const first = setup()
    await waitFor(() => expect(first.result.current.weekReady).toBe(true))
    expect(first.result.current.selectedWeek).toBe(3)
    expect(first.result.current.recordedWeeks.get(2)?.count).toBe(8)
    first.unmount()

    db.recorded = () => Promise.resolve([1, 2, 3, 4, 5, 6, 7, 8].map((w) => ({ weekNumber: w, attendeeCount: 4, playedOn: null })))
    const all = setup()
    await waitFor(() => expect(all.result.current.weekReady).toBe(true))
    expect(all.result.current.selectedWeek).toBe(8)
  })

  it('a failed load clears the previous week and blocks Save, so it cannot overwrite this week', async () => {
    const { result } = setup()
    await loaded(result, 4)

    db.load = () => Promise.resolve({ data: null, error: { message: 'network down' } })
    await act(() => result.current.selectWeek(2))
    await waitFor(() => expect(result.current.loadFailed).toBe(true))

    expect(result.current.selectedWeek).toBe(2)
    expect(result.current.attendedCount).toBe(0) // week 1's players are gone from the screen
    expect(result.current.errorMsg).toContain("Couldn't load Week 2")

    await act(() => result.current.handleSaveWeek())
    expect(db.upserts).toHaveLength(0) // nothing written

    // Retry recovers and re-enables saving
    db.load = () => Promise.resolve({ data: seated(['p5', 'p6']), error: null })
    await act(() => result.current.retryLoad())
    expect(result.current.loadFailed).toBe(false)
    expect(seatedIds(result)).toEqual(['p5', 'p6'])
  })

  it('a slow load for an earlier week never replaces a later one (sequence guard)', async () => {
    const slow = deferred<LoadResult>()
    const { result } = setup()
    await loaded(result, 4)

    db.load = (week) => (week === 2 ? slow.promise : Promise.resolve({ data: seated(['p6']), error: null }))
    await act(() => result.current.selectWeek(2))
    await act(() => result.current.selectWeek(3))
    await waitFor(() => expect(seatedIds(result)).toEqual(['p6']))

    await act(async () => slow.resolve({ data: seated(['p1', 'p2']), error: null }))
    expect(result.current.selectedWeek).toBe(3)
    expect(seatedIds(result)).toEqual(['p6'])
  })

  it('asks before switching weeks with unsaved seating, and stays put if the admin cancels', async () => {
    const { result } = setup()
    await loaded(result, 4)

    act(() => result.current.handleBenchPlayerTap(roster[4]))
    expect(result.current.isDirty).toBe(true)

    confirm.mockResolvedValue(false)
    await act(() => result.current.selectWeek(2))
    expect(titles()[0]).toContain('Discard Week 1')
    expect(result.current.selectedWeek).toBe(1)
    expect(result.current.attendedCount).toBe(5)
  })

  it('cannot switch weeks while a save is running', async () => {
    const { result } = setup()
    await loaded(result, 4)

    let save!: Promise<void>
    act(() => { save = result.current.handleSaveWeek() })
    expect(result.current.saving).toBe(true)
    await act(() => result.current.selectWeek(2))
    expect(result.current.selectedWeek).toBe(1)
    await act(() => save)
    expect(result.current.isDirty).toBe(false)
  })

  it('a player removed from a court is saved as absent for that week', async () => {
    const { result } = setup()
    await loaded(result, 4)

    const slot = result.current.courts[0].slots.find((s) => s.playerId === 'p2')!
    act(() => result.current.handleRemoveFromSlot(slot.slotId))
    await act(() => result.current.handleSaveWeek())

    expect(db.upserts).toHaveLength(1)
    const rows = db.upserts[0]
    expect(rows.every((r) => r.week_number === 1)).toBe(true)
    expect(rows.find((r) => r.player_id === 'p2')).toMatchObject({ attended: false })
    expect(rows.filter((r) => r.attended).map((r) => r.player_id).sort()).toEqual(['p1', 'p3', 'p4'])
  })

  describe('replace confirm', () => {
    it('is not asked when a recorded week is saved unchanged', async () => {
      const { result } = setup()
      await loaded(result, 4)
      await act(() => result.current.handleSaveWeek())
      expect(confirm).not.toHaveBeenCalled()
      expect(db.upserts).toHaveLength(1)
    })

    it('is not asked for a week with no saved results', async () => {
      const { result } = setup()
      await loaded(result, 4)
      await act(() => result.current.selectWeek(2))
      await loaded(result, 0)
      roster.slice(0, 4).forEach((p) => act(() => result.current.handleBenchPlayerTap(p)))
      await act(() => result.current.handleSaveWeek())
      expect(confirm).not.toHaveBeenCalled()
      expect(db.upserts).toHaveLength(1)
    })

    it('is asked when a recorded week changed, and cancelling writes nothing', async () => {
      const { result } = setup()
      await loaded(result, 4)
      act(() => result.current.handleSwapTeams(1))
      confirm.mockResolvedValue(false)
      await act(() => result.current.handleSaveWeek())
      expect(titles()).toEqual(['Week 1 already has results for 4 players. Replace them?'])
      expect(db.upserts).toHaveLength(0)
      expect(result.current.isDirty).toBe(true)
    })
  })

  it('Swap 1st/2nd trades the teams and keeps the points with the places', async () => {
    const { result } = setup()
    await loaded(result, 4)
    act(() => result.current.handleSwapTeams(1))
    const slots = result.current.courts[0].slots
    expect(slots.map((s) => s.playerId)).toEqual(['p3', 'p4', 'p1', 'p2'])
    expect(slots.map((s) => s.points)).toEqual([2, 2, 1, 1])
    expect(result.current.announcement).toContain('swapped')
  })

  describe('draft', () => {
    it('keeps unsaved seating, offers it on reopening, restores it, and clears it after a save', async () => {
      const first = setup()
      await loaded(first.result, 4)
      act(() => first.result.current.handleBenchPlayerTap(roster[4]))
      await waitFor(() => expect(readDraft(1)?.courts[1].slots[0].playerId).toBe('p5'))
      first.unmount()

      const { result } = setup()
      await waitFor(() => expect(result.current.draftOffer?.week).toBe(1))
      expect(result.current.attendedCount).toBe(4) // nothing restored until asked
      act(() => result.current.restoreDraft())
      expect(seatedIds(result)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
      expect(result.current.isDirty).toBe(true)

      await act(() => result.current.handleSaveWeek())
      expect(db.upserts).toHaveLength(1)
      expect(readDraft(1)).toBeNull()
    })

    it('discarding the offer deletes the draft', async () => {
      const first = setup()
      await loaded(first.result, 4)
      act(() => first.result.current.handleBenchPlayerTap(roster[4]))
      await waitFor(() => expect(readDraft(1)).not.toBeNull())
      first.unmount()

      const { result } = setup()
      await waitFor(() => expect(result.current.draftOffer).not.toBeNull())
      act(() => result.current.discardDraft())
      expect(result.current.draftOffer).toBeNull()
      expect(readDraft(1)).toBeNull()
    })

    it('a save hides an open offer, so Restore cannot bring back the superseded draft (RV-E-02)', async () => {
      const first = setup()
      await loaded(first.result, 4)
      act(() => first.result.current.handleBenchPlayerTap(roster[4]))
      await waitFor(() => expect(readDraft(1)).not.toBeNull())
      first.unmount()

      const { result } = setup()
      await waitFor(() => expect(result.current.draftOffer).not.toBeNull())
      await act(() => result.current.handleSaveWeek()) // saved as loaded, offer ignored
      expect(db.upserts).toHaveLength(1)
      expect(result.current.draftOffer).toBeNull()
      expect(readDraft(1)).toBeNull()
    })

    it('editing while the offer is open declines it and stores the new seating (RV-E-03)', async () => {
      const first = setup()
      await loaded(first.result, 4)
      act(() => first.result.current.handleBenchPlayerTap(roster[4]))
      await waitFor(() => expect(readDraft(1)).not.toBeNull())
      first.unmount()

      const { result } = setup()
      await waitFor(() => expect(result.current.draftOffer).not.toBeNull())
      act(() => result.current.handleBenchPlayerTap(roster[5]))
      await waitFor(() => expect(result.current.draftOffer).toBeNull())
      await waitFor(() => expect(readDraft(1)?.courts[1].slots[0].playerId).toBe('p6'))
      expect(result.current.hasStoredDraft()).toBe(true)
    })

    it('a draft equal to the saved seating is dropped without asking', async () => {
      const first = setup()
      await loaded(first.result, 4)
      act(() => first.result.current.handleBenchPlayerTap(roster[4]))
      await waitFor(() => expect(readDraft(1)).not.toBeNull())
      const slot = first.result.current.courts[1].slots[0].slotId
      act(() => first.result.current.removeFromSlot(slot)) // back to what was loaded
      await waitFor(() => expect(readDraft(1)).toBeNull())
    })
  })

  describe('stale check before saving', () => {
    it('stops when the week was saved elsewhere, and saves nothing unless the admin insists', async () => {
      const { result } = setup()
      await loaded(result, 4)
      act(() => result.current.handleBenchPlayerTap(roster[4]))
      db.load = () => Promise.resolve({ data: seated(['p1', 'p2', 'p3', 'p6']), error: null })

      confirm.mockImplementation((o) => Promise.resolve(!o.title.includes('changed since')))
      await act(() => result.current.handleSaveWeek())
      expect(titles().at(-1)).toBe('Week 1 changed since you opened it')
      expect(db.upserts).toHaveLength(0)
      expect(result.current.staleWeek).toBe(1)
    })

    it('Save anyway writes this screen and marks their extra attendee absent', async () => {
      const { result } = setup()
      await loaded(result, 4)
      act(() => result.current.handleBenchPlayerTap(roster[4]))
      db.load = () => Promise.resolve({ data: seated(['p1', 'p2', 'p3', 'p6']), error: null })

      await act(() => result.current.handleSaveWeek())
      expect(db.upserts).toHaveLength(1)
      const rows = db.upserts[0]
      expect(rows.filter((r) => r.attended).map((r) => r.player_id).sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
      expect(rows.find((r) => r.player_id === 'p6')).toMatchObject({ attended: false })
      expect(result.current.staleWeek).toBeNull()
    })

    it('Reload shows the saved version and drops the draft', async () => {
      const { result } = setup()
      await loaded(result, 4)
      act(() => result.current.handleBenchPlayerTap(roster[4]))
      await waitFor(() => expect(readDraft(1)).not.toBeNull())
      db.load = () => Promise.resolve({ data: seated(['p1', 'p2', 'p3', 'p6']), error: null })
      await act(async () => result.current.reloadWeek())
      await waitFor(() => expect(seatedIds(result)).toEqual(['p1', 'p2', 'p3', 'p6']))
      expect(readDraft(1)).toBeNull()
      expect(result.current.draftOffer).toBeNull()
    })
  })

  describe('played on', () => {
    it('defaults a new week to the latest Wednesday and saves it with the results', async () => {
      db.recorded = () => Promise.resolve([{ weekNumber: 1, attendeeCount: 4, playedOn: '2026-12-09' }])
      const { result } = setup()
      await waitFor(() => expect(result.current.selectedWeek).toBe(2))
      await loaded(result, 0)
      expect(result.current.playedOn).toBe('2026-12-16')
      roster.slice(0, 4).forEach((p) => act(() => result.current.handleBenchPlayerTap(p)))
      await act(() => result.current.handleSaveWeek())
      expect(db.metaWrites).toEqual([{ week: 2, fields: { playedOn: '2026-12-16' } }])
    })

    it('a ?week= link whose rows land before the recorded weeks keeps the stored date (RV-E-01)', async () => {
      const slow = deferred<Recorded[]>()
      db.recorded = () => slow.promise
      const { result } = setup(undefined, 1)
      await loaded(result, 4)
      expect(result.current.playedOn).toBe('') // unknown yet: no guess
      await act(async () => slow.resolve([{ weekNumber: 1, attendeeCount: 4, playedOn: '2026-10-28' }]))
      await waitFor(() => expect(result.current.playedOn).toBe('2026-10-28'))
      await act(() => result.current.handleSaveWeek())
      expect(db.upserts).toHaveLength(1)
      expect(db.metaWrites).toEqual([])
    })

    it('when the recorded check fails, a save writes no date unless the admin set one (RV-E-01)', async () => {
      db.recorded = () => Promise.reject(new Error('offline'))
      const { result } = setup()
      await waitFor(() => expect(result.current.recordedFailed).toBe(true))
      await loaded(result, 4)
      expect(result.current.playedOn).toBe('')
      await act(() => result.current.handleSaveWeek())
      expect(db.metaWrites).toEqual([])

      act(() => result.current.setPlayedOn('2026-10-28'))
      await act(() => result.current.handleSaveWeek())
      expect(db.metaWrites).toEqual([{ week: 1, fields: { playedOn: '2026-10-28' } }])
    })

    it('keeps a recorded week\'s date and writes nothing when it is unchanged', async () => {
      db.recorded = () => Promise.resolve([{ weekNumber: 1, attendeeCount: 4, playedOn: '2026-12-09' }])
      const { result } = setup()
      await waitFor(() => expect(result.current.selectedWeek).toBe(2))
      await act(() => result.current.selectWeek(1))
      await loaded(result, 4)
      expect(result.current.playedOn).toBe('2026-12-09')
      await act(() => result.current.handleSaveWeek())
      expect(db.metaWrites).toEqual([])
    })
  })

  it('Remove offers an Undo that puts the player back in the same slot', async () => {
    const toast = vi.fn<ToastApi['push']>(() => 1)
    const { result } = setup(toast)
    await loaded(result, 4)
    const slot = result.current.courts[0].slots[1]
    act(() => result.current.handleRemoveFromSlot(slot.slotId))
    expect(result.current.attendedCount).toBe(3)
    const action = toast.mock.calls[0][2]!.action!
    expect(action.label).toBe('Undo')
    act(() => action.onClick())
    expect(result.current.courts[0].slots[1].playerId).toBe(slot.playerId)
    expect(result.current.isDirty).toBe(false)
  })

  it('a Remove Undo from another week is too late and seats nobody (RV-E-05)', async () => {
    const toast = vi.fn<ToastApi['push']>(() => 1)
    const { result } = setup(toast)
    await loaded(result, 4)
    act(() => result.current.handleRemoveFromSlot(result.current.courts[0].slots[1].slotId))
    const action = toast.mock.calls[0][2]!.action!
    await act(() => result.current.selectWeek(2)) // confirm says discard
    await loaded(result, 0)
    let out: unknown
    act(() => { out = action.onClick() })
    expect(out).toBe(false)
    expect(result.current.attendedCount).toBe(0)
  })

  it('Reset and Select All ask first; Reset names the week', async () => {
    const { result } = setup()
    await loaded(result, 4)
    confirm.mockResolvedValue(false)
    await act(() => result.current.handleResetCourtAssignments())
    await act(() => result.current.handleSelectAll())
    expect(titles()).toEqual(["Clear Week 1's seating?", 'Seat all 6 players?'])
    expect(result.current.attendedCount).toBe(4)
  })

  it('seating announces where the player landed and the roster is in name order', async () => {
    const { result } = setup()
    await loaded(result, 4)
    act(() => result.current.handleBenchPlayerTap(roster[4]))
    expect(result.current.announcement).toBe('P5: Court 2, 1st place')
    expect(result.current.nextTarget).toMatchObject({ courtNumber: 2, teamPlace: 1, playerIndex: 2 })
    expect(result.current.filteredRoster.map((p) => p.name)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'])
  })

  it('quick add shows the friendly duplicate-name error under the field and seats nobody', async () => {
    const { result, onAddNewPlayerToRoster } = setup()
    await loaded(result, 4)

    db.insert = () => Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value' } })
    act(() => result.current.setNewPlayerName('P1'))
    await act(() => result.current.handleQuickAddPlayer(submit))

    expect(result.current.quickAddStatus).toEqual({ kind: 'error', text: 'Another active player already has that name.' })
    expect(result.current.errorMsg).toBeNull()
    expect(onAddNewPlayerToRoster).not.toHaveBeenCalled()
    expect(result.current.attendedCount).toBe(4)
  })

  it('quick add creates the player with zero totals and seats them', async () => {
    const { result, onAddNewPlayerToRoster } = setup()
    await loaded(result, 4)

    db.insert = () => Promise.resolve({ data: { id: 'new-1', name: 'Zed', weeks_played: 0, total_points: 0 }, error: null })
    act(() => result.current.setNewPlayerName('Zed'))
    await act(() => result.current.handleQuickAddPlayer(submit))

    expect(onAddNewPlayerToRoster).toHaveBeenCalledWith(expect.objectContaining({ id: 'new-1', weeksPlayed: 0, totalPoints: 0 }))
    expect(result.current.attendedPlayerIds.has('new-1')).toBe(true)
    expect(result.current.quickAddStatus?.text).toBe('Added Zed on Court 2, 1st place.')
    expect(result.current.quickAdding).toBe(false)
  })
})
