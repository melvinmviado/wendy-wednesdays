import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import type { WeeklyResult } from '@/types/leaderboard'

const week = (weekNumber: number): WeeklyResult => ({
  weekNumber,
  playedOn: null,
  notes: null,
  podiumPhotoUrl: null,
  attendeeCount: 4,
  teams: [
    { courtNumber: 1, finishOrder: 1, players: [{ playerId: 'a', name: 'Ann', points: 2 }, { playerId: 'b', name: 'Bo', points: 2 }] },
    { courtNumber: 1, finishOrder: 2, players: [{ playerId: 'c', name: 'Cy', points: 1 }, { playerId: 'd', name: 'Di', points: 1 }] },
  ],
})

vi.mock('@/lib/supabase', async (orig) => ({ ...(await orig<typeof import('@/lib/supabase')>()), isSupabaseConfigured: true }))
vi.mock('@/hooks/useWeeklyResults', () => ({
  useWeeklyResults: () => ({ results: [week(1), week(2), week(3)], loading: false, error: null, refresh: async () => {} }),
}))

import { WeeklyResultsScreen } from './WeeklyResultsScreen'

const screenFor = (props: { initialWeek: number | null; isAdmin?: boolean; onWeekChange?: (w: number) => void }) => (
  <MemoryRouter>
    <WeeklyResultsScreen isAdmin={props.isAdmin ?? false} initialWeek={props.initialWeek} onWeekChange={props.onWeekChange} />
  </MemoryRouter>
)

describe('WeeklyResultsScreen', () => {
  it('has one page heading, and follows a new requested week without a remount', () => {
    const { rerender } = render(screenFor({ initialWeek: 1 }))
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 2, name: 'Week 1' })).toBeInTheDocument()

    rerender(screenFor({ initialWeek: 2 }))
    expect(screen.getByRole('heading', { level: 2, name: 'Week 2' })).toBeInTheDocument()

    // No week asked for (a plain tab click) keeps the one on screen
    rerender(screenFor({ initialWeek: null }))
    expect(screen.getByRole('heading', { level: 2, name: 'Week 2' })).toBeInTheDocument()
  })

  it('reports a picked week so the URL can follow', async () => {
    const onWeekChange = vi.fn()
    render(screenFor({ initialWeek: null, onWeekChange }))
    expect(screen.getByRole('heading', { level: 2, name: 'Week 3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Week 1' }))
    expect(onWeekChange).toHaveBeenCalledWith(1)
    expect(screen.getByRole('heading', { level: 2, name: 'Week 1' })).toBeInTheDocument()
  })

  it('a linked week that is not shown moves the URL to the week on screen (RV-P-05)', () => {
    const onWeekChange = vi.fn()
    render(screenFor({ initialWeek: 7, onWeekChange }))
    expect(screen.getByRole('heading', { level: 2, name: 'Week 3' })).toBeInTheDocument()
    expect(onWeekChange).toHaveBeenCalledWith(3)
  })

  it('gives admins an Edit link to that week in results entry', () => {
    render(screenFor({ initialWeek: 2, isAdmin: true }))
    expect(screen.getByRole('link', { name: 'Edit week 2' })).toHaveAttribute('href', '/admin/results?week=2')
  })
})
