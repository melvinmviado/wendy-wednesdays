import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LeaderboardTable } from './LeaderboardTable'
import { StandingsLegend } from './leaderboard/StandingsLegend'
import { ordinal, rankLabelSpoken } from './RankBadge'
import type { PlayerScore } from '@/types/leaderboard'

const p = (id: string, name: string, totalPoints: number, weeksPlayed: number): PlayerScore => ({ id, name, totalPoints, weeksPlayed })
const players = [p('a', 'Ada Lovelace', 42, 6), p('b', 'Bob Smith', 30, 5), p('c', 'Cy Young', 30, 3), p('d', 'Di Prince', 10, 1)]

describe('LeaderboardTable', () => {
  it('names each player with a real button that includes rank and points, and leaves rows plain', async () => {
    const onSelect = vi.fn()
    render(<LeaderboardTable players={players} onSelectPlayer={onSelect} />)
    const ada = screen.getByRole('button', { name: 'Ada Lovelace, 1st, 42 points. Open stats' })
    expect(screen.getByRole('button', { name: 'Bob Smith, tied 2nd, 30 points. Open stats' })).toBeInTheDocument()
    for (const row of screen.getAllByRole('row')) {
      expect(row).not.toHaveAttribute('tabindex')
      expect(row).not.toHaveAttribute('aria-label')
    }
    await userEvent.tab() // the first focus stop is the first player's button
    expect(ada).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ rank: 1, tied: false, player: expect.objectContaining({ id: 'a' }) }))
  })

  it('a click anywhere on the row opens stats once, without the row becoming a control (RV-P-01)', async () => {
    const onSelect = vi.fn()
    render(<LeaderboardTable players={players} onSelectPlayer={onSelect} />)
    const bob = screen.getByText('Bob Smith').closest('tr')!
    expect(bob).not.toHaveAttribute('role')
    expect(bob).not.toHaveClass('relative')
    await userEvent.click(within(bob).getByText('30'))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ player: expect.objectContaining({ id: 'b' }) }))
    await userEvent.click(within(bob).getByRole('button')) // the name button: still exactly one call
    expect(onSelect).toHaveBeenCalledTimes(2)
  })

  it('shows weeks played: a Wks column and a muted line under the name', () => {
    render(<LeaderboardTable players={players} />)
    expect(screen.getByRole('columnheader', { name: 'Wks' })).toHaveClass('sm:table-cell')
    const cy = screen.getByText('Cy Young').closest('tr')!
    expect(within(cy).getByText('3 wks')).toHaveClass('sm:hidden')
    expect(within(screen.getByText('Di Prince').closest('tr')!).getByText('1 wk')).toBeInTheDocument()
  })

  it('reads tied ranks as "tied 2nd" while showing T2', () => {
    render(<LeaderboardTable players={players} />)
    const bob = screen.getByText('Bob Smith').closest('tr')!
    expect(within(bob).getByText('T2')).toHaveAttribute('aria-hidden', 'true')
    expect(within(bob).getByText('tied 2nd')).toHaveClass('sr-only')
  })

  it('marks the signed-in player row', () => {
    render(<LeaderboardTable players={players} myPlayerId="c" />)
    expect(within(screen.getByText('Cy Young').closest('tr')!).getByText('You')).toBeInTheDocument()
    expect(screen.getAllByText('You')).toHaveLength(1)
  })

  it('keeps true ranks when filtering', () => {
    render(<LeaderboardTable players={players} searchQuery="cy" onSelectPlayer={() => {}} />)
    expect(screen.getByRole('button', { name: /^Cy Young, tied 2nd/ })).toBeInTheDocument()
    expect(screen.queryByText('Ada Lovelace')).toBeNull()
  })
})

describe('rank labels', () => {
  it.each([[1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [11, '11th'], [12, '12th'], [13, '13th'], [21, '21st'], [22, '22nd'], [103, '103rd']])(
    '%i -> %s',
    (n, s) => expect(ordinal(n)).toBe(s),
  )
  it('says tied', () => expect(rankLabelSpoken(2, true)).toBe('tied 2nd'))
})

describe('StandingsLegend', () => {
  it('uses the medal tokens, not raw colours', () => {
    const { container } = render(<StandingsLegend />)
    const dots = [...container.querySelectorAll('[data-medal]')]
    expect(dots.map((d) => d.className)).toEqual([expect.stringContaining('bg-gold'), expect.stringContaining('bg-silver'), expect.stringContaining('bg-bronze')])
    expect(container.innerHTML).not.toMatch(/amber-|slate-/)
    expect(screen.getByText('T2 = tied')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'How scoring works' })).toHaveAttribute('href', '/rules')
  })
})
