import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { createDemoPairApi, demoPairNight } from '@/data/pairNightsDemo'
import { usePairNightsAdmin } from '@/hooks/usePairNightsAdmin'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairNight } from '@/types/pairs'
import { AdminPairTeams } from './AdminPairTeams'
import { CourtAssignmentsSettings } from './CourtAssignmentsSettings'
import { PairNightsPanel } from './PairNightsPanel'

const players: PlayerScore[] = Array.from({ length: 6 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, weeksPlayed: 0, totalPoints: 0 }))
const D = '2026-12-23'
const demo = (capacity = 12) =>
  createDemoPairApi({ players: () => players, nights: [demoPairNight(D, capacity), demoPairNight('2026-12-30', capacity)], persist: false })

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
const click = (el: Element) => act(async () => { fireEvent.click(el) })
const type = (el: Element, value: string) => act(async () => { fireEvent.change(el, { target: { value } }) })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(new Date('2026-12-17T15:00:00Z'))
  localStorage.clear()
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
})
afterEach(() => vi.useRealTimers())

describe('PairNightsPanel', () => {
  function Panel({ api, toast }: { api: ReturnType<typeof demo>; toast: (k: 'success' | 'error', m: string) => void }) {
    const admin = usePairNightsAdmin(api)
    return <PairNightsPanel admin={admin} toast={toast} />
  }

  it('lists the nights and saves a capacity change', async () => {
    const toast = vi.fn()
    render(<Panel api={demo()} toast={toast} />)
    await flush()
    expect(screen.getAllByText(/Fixed pairs • 0 \/ 12 teams • No season points/)).toHaveLength(2)

    await click(screen.getByRole('button', { name: 'Edit Wed, Dec 23' }))
    const form = screen.getByRole('form', { name: 'Night of Wed, Dec 23' })
    expect(within(form).getByLabelText('Starts')).toHaveValue('2026-12-23T20:00')
    expect(within(form).getByLabelText('Registration closes')).toHaveValue('2026-12-22T20:00')
    expect(within(form).getByRole('button', { name: 'Save night' })).toBeDisabled()
    await type(within(form).getByLabelText('Capacity (teams)'), '10')
    await click(within(form).getByRole('button', { name: 'Save night' }))
    await flush()

    expect(toast).toHaveBeenCalledWith('success', 'Night saved.')
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.getByText(/Fixed pairs • 0 \/ 10 teams/)).toBeInTheDocument()
  })

  it('refuses a capacity below the registered teams, inline, without saving', async () => {
    const api = demo()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    await api.register({ sessionDate: D, partnerId: 'p4', asPlayerId: 'p3' })
    const save = vi.spyOn(api, 'saveNight')
    render(<Panel api={api} toast={vi.fn()} />)
    await flush()
    await click(screen.getByRole('button', { name: 'Edit Wed, Dec 23' }))
    const form = screen.getByRole('form', { name: 'Night of Wed, Dec 23' })
    await type(within(form).getByLabelText('Capacity (teams)'), '1')
    await click(within(form).getByRole('button', { name: 'Save night' }))
    expect(within(form).getByText("2 teams are registered, so the capacity can't go below that.")).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })

  it('adds a night on the next free Wednesday', async () => {
    const toast = vi.fn()
    render(<Panel api={demo()} toast={toast} />)
    await flush()
    await click(screen.getByRole('button', { name: 'Add night' }))
    const form = screen.getByRole('form', { name: 'Add a night' })
    expect(within(form).getByLabelText('Starts')).toHaveValue('2027-01-06T20:00')
    await click(within(form).getByRole('button', { name: 'Add night' }))
    await flush()
    expect(toast).toHaveBeenCalledWith('success', 'Night added.')
    expect(screen.getByRole('button', { name: 'Edit Wed, Jan 6' })).toBeInTheDocument()
  })
})

describe('AdminPairTeams', () => {
  function Teams({ api, toast, nights }: { api: ReturnType<typeof demo>; toast: (k: 'success' | 'error', m: string) => void; nights: PairNight[] }) {
    const [now] = useState(() => new Date())
    return <AdminPairTeams nights={nights} now={now} players={players} toast={toast} api={api} />
  }
  const nights = (capacity = 12) => [demoPairNight(D, capacity), demoPairNight('2026-12-30', capacity)].map((n) => ({ ...n, teamCount: 0 }))

  it('adds a team after the cutoff, then removes it', async () => {
    vi.setSystemTime(new Date('2026-12-23T02:00:00Z')) // Tue 9 PM Toronto: players are locked out
    const toast = vi.fn()
    render(<Teams api={demo()} toast={toast} nights={nights()} />)
    await flush()
    expect(screen.getByText(/0\/12 teams • registration closed/)).toBeInTheDocument()

    const form = screen.getByRole('form', { name: 'Add a team' })
    // Search and tap: picking Player 1 moves focus to Player 2, then to Add.
    await type(within(form).getByLabelText('Player 1'), 'player 1')
    await click(within(form).getByRole('button', { name: 'Player 1' }))
    expect(within(form).getByLabelText('Player 2')).toHaveFocus()
    await type(within(form).getByLabelText('Player 2'), 'player')
    const matches = within(form).getByRole('list', { name: 'Player 2 matches' })
    expect(within(matches).queryByRole('button', { name: 'Player 1' })).not.toBeInTheDocument() // can't partner yourself
    await click(within(matches).getByRole('button', { name: 'Player 2' }))
    expect(within(form).getByRole('button', { name: 'Add team' })).toHaveFocus()
    await click(within(form).getByRole('button', { name: 'Add team' }))
    await flush()
    expect(toast).toHaveBeenCalledWith('success', 'Added Player 1 & Player 2.')
    const list = screen.getByRole('list', { name: 'Teams' })
    expect(within(list).getByText('Player 1 & Player 2')).toBeInTheDocument()
    // Ready for the next team: Player 1 is empty and focused.
    expect(within(form).getByLabelText('Player 1')).toHaveValue('')
    expect(within(form).getByLabelText('Player 1')).toHaveFocus()

    await click(within(list).getByRole('button', { name: 'Remove team Player 1 & Player 2' }))
    expect(within(list).getByText(/Re-adding them puts them at the end of the list/)).toBeInTheDocument()
    await click(within(list).getByRole('button', { name: 'Remove' }))
    await flush()
    expect(toast).toHaveBeenCalledWith('success', 'Removed Player 1 & Player 2.')
    expect(screen.getByText('No teams yet.')).toBeInTheDocument()
  })

  it('picks with Enter when one name matches, and lists players on a team as disabled', async () => {
    const api = demo()
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    render(<Teams api={api} toast={vi.fn()} nights={nights()} />)
    await flush()
    const form = screen.getByRole('form', { name: 'Add a team' })
    await type(within(form).getByLabelText('Player 1'), 'player')
    expect(within(form).getByRole('button', { name: 'Player 1 (on a team)' })).toBeDisabled()
    await type(within(form).getByLabelText('Player 1'), 'player 3')
    await act(async () => { fireEvent.keyDown(within(form).getByLabelText('Player 1'), { key: 'Enter' }) })
    expect(within(form).getByText('Player 3', { selector: 'p' })).toBeInTheDocument()
    expect(within(form).getByLabelText('Player 2')).toHaveFocus()
  })

  it('disables the form once the night is full', async () => {
    const api = demo(1)
    await api.register({ sessionDate: D, partnerId: 'p2', asPlayerId: 'p1' })
    render(<Teams api={api} toast={vi.fn()} nights={nights(1)} />)
    await flush()
    const form = screen.getByRole('form', { name: 'Add a team' })
    expect(within(form).getByLabelText('Player 1')).toBeDisabled()
    expect(within(form).getByText('Every team spot is taken. Raise the capacity in Setup to add more.')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Add team' })).toBeDisabled()
  })

  it('shows the server refusal as a toast and keeps the list', async () => {
    const api = demo()
    const toast = vi.fn()
    render(<Teams api={{ ...api, adminRegister: () => Promise.reject(new Error('boom')) }} toast={toast} nights={nights()} />)
    await flush()
    const form = screen.getByRole('form', { name: 'Add a team' })
    await type(within(form).getByLabelText('Player 1'), 'player 1')
    await click(within(form).getByRole('button', { name: 'Player 1' }))
    await type(within(form).getByLabelText('Player 2'), 'player 2')
    await click(within(form).getByRole('button', { name: 'Player 2' }))
    await click(within(form).getByRole('button', { name: 'Add team' }))
    await flush()
    expect(toast).toHaveBeenCalledWith('error', 'Something went wrong. Please try again.')
    expect(screen.getByText('No teams yet.')).toBeInTheDocument()
  })
})

describe('CourtAssignmentsSettings on a Fixed Pairing Night', () => {
  it('hides Generate now for a pair night, and shows it otherwise', async () => {
    const { rerender } = render(<CourtAssignmentsSettings eventSettings={null} toast={vi.fn()} pairNightDates={[D]} />, { wrapper: MemoryRouter })
    await flush()
    expect(screen.getByText(/is a Fixed Pairing Night: teams register on their own/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate now' })).not.toBeInTheDocument()
    rerender(<CourtAssignmentsSettings eventSettings={null} toast={vi.fn()} pairNightDates={[]} />)
    expect(screen.getByRole('button', { name: 'Generate now' })).toBeInTheDocument()
  })
})
