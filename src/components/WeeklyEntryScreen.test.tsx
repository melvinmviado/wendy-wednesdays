import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import type { PlayerScore } from '@/types/leaderboard'
import { WeeklyEntryScreen } from './WeeklyEntryScreen'

// Demo mode (tests have no Supabase): weeks live in localStorage under wendy_weekly_scores_w{n}.
const roster: PlayerScore[] = ['Dee', 'Ana', 'Cy', 'Bo', 'Eve'].map((name, i) => ({ id: `p${i + 1}`, name, weeksPlayed: 0, totalPoints: 0 }))
const seedWeek1 = () =>
  localStorage.setItem(
    'wendy_weekly_scores_w1',
    JSON.stringify(
      ['p1', 'p2', 'p3', 'p4'].map((playerId, i) => ({ playerId, weekNumber: 1, attended: true, courtNumber: 1, finishOrder: i < 2 ? 1 : 2, points: i < 2 ? 2 : 1 })),
    ),
  )

const renderScreen = (onBack = vi.fn(), url = '/admin/results') => {
  render(
    <MemoryRouter initialEntries={[url]}>
      <WeeklyEntryScreen roster={roster} onBack={onBack} onLeaderboardUpdated={() => {}} onAddNewPlayerToRoster={() => {}} />
    </MemoryRouter>,
  )
  return onBack
}

beforeEach(() => {
  localStorage.clear()
  seedWeek1()
})

describe('WeeklyEntryScreen', () => {
  it('opens on the first unrecorded week and marks recorded weeks', async () => {
    renderScreen()
    expect(await screen.findByRole('button', { name: /Week 2, not recorded/, pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Week 1, recorded: 4 players/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('opens the week named by ?week= instead of the default, under the Record results heading', async () => {
    renderScreen(vi.fn(), '/admin/results?week=1')
    expect(screen.getByRole('heading', { name: 'Record results' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Week 1, recorded/, pressed: true })).toBeInTheDocument()
  })

  it('ignores a ?week= outside the season', async () => {
    renderScreen(vi.fn(), '/admin/results?week=9')
    expect(await screen.findByRole('button', { name: /Week 2, not recorded/, pressed: true })).toBeInTheDocument()
  })

  it('asks before replacing a recorded week whose seating changed, then saves', async () => {
    const user = userEvent.setup()
    renderScreen()
    await user.click(await screen.findByRole('button', { name: /Week 1, recorded/ }))
    await user.click(await screen.findByRole('button', { name: 'Swap 1st/2nd place teams on Court 1' }))
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Save Week 1/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Week 1 already has results for 4 players. Replace them?' })
    await user.click(within(dialog).getByRole('button', { name: 'Replace Week 1' }))
    expect(await screen.findByRole('dialog', { name: 'Week 1 saved' })).toBeInTheDocument()
    expect(screen.queryByText('Unsaved changes')).toBeNull()
  })

  it('the roster is in name order, Enter seats the only search match, and the search clears', async () => {
    const user = userEvent.setup()
    renderScreen()
    await screen.findByRole('button', { name: /Week 2, not recorded/, pressed: true })
    const roster = within(screen.getByRole('region', { name: 'Roster' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Seat Ana' })).toBeEnabled())
    expect(roster.getAllByRole('button', { name: /^Seat / }).map((b) => b.textContent)).toEqual(['Ana', 'Bo', 'Cy', 'Dee', 'Eve'])

    const search = screen.getByRole('searchbox', { name: 'Search roster' })
    await user.type(search, 'ev{Enter}')
    expect(search).toHaveValue('')
    expect(search).toHaveFocus()
    expect(screen.getByRole('button', { name: /^Eve, Court 1, 1st place team/ })).toBeInTheDocument()
    expect(roster.getByRole('button', { name: /^Eve, Court 1, 1st place/ })).toHaveTextContent('C1 · 1st')
  })

  it('confirms before the back button leaves with unsaved changes', async () => {
    const user = userEvent.setup()
    const onBack = renderScreen()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Seat Ana' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Seat Ana' }))
    await user.click(screen.getByRole('button', { name: 'Admin dashboard' }))
    const dialog = await screen.findByRole('dialog', { name: 'Leave Week 2 without saving?' })
    expect(dialog).toHaveTextContent('This device keeps your seating') // true: the draft is stored
    await user.click(within(dialog).getByRole('button', { name: 'Stay' }))
    expect(onBack).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Admin dashboard' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Leave without saving' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})
