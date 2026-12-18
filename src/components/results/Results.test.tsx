import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ResultTeam } from '@/types/leaderboard'
import { CourtResultCard } from './CourtResultCard'
import { WeekPhoto } from './WeekPhoto'

const data = vi.hoisted(() => ({ removeWeekPhoto: vi.fn(async () => {}), uploadWeekPhoto: vi.fn(async () => {}) }))
vi.mock('@/data/weeklyResults', () => data)

beforeEach(() => {
  data.removeWeekPhoto.mockClear()
})

describe('WeekPhoto', () => {
  it('renders nothing for visitors when the week has no photo', () => {
    const { container } = render(<WeekPhoto weekNumber={3} photoUrl={null} isAdmin={false} onChanged={() => {}} />)
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByText('No podium photo yet')).not.toBeInTheDocument()
  })

  it('shows admins a placeholder with Add photo', () => {
    render(<WeekPhoto weekNumber={3} photoUrl={null} isAdmin onChanged={() => {}} />)
    expect(screen.getByText('No podium photo yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add photo' })).toBeInTheDocument()
  })

  it('asks before removing the photo, and only removes it on confirm', async () => {
    const user = userEvent.setup()
    const onChanged = vi.fn()
    render(<WeekPhoto weekNumber={3} photoUrl="https://x.test/p.jpg" isAdmin onChanged={onChanged} />)

    await user.click(screen.getByRole('button', { name: 'Remove photo' }))
    const dialog = screen.getByRole('dialog', { name: 'Remove the Week 3 photo?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(data.removeWeekPhoto).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Remove photo' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove photo' }))
    expect(data.removeWeekPhoto).toHaveBeenCalledWith(3)
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalled())
  })
})

describe('CourtResultCard', () => {
  const team = (finishOrder: number, names: string[], points: number): ResultTeam => ({
    courtNumber: 2,
    finishOrder,
    players: names.map((name) => ({ playerId: name, name, points })),
  })

  it('says who won the court and what the chip means, with shared points once per team', () => {
    render(<CourtResultCard courtNumber={2} teams={[team(1, ['Ann', 'Bo'], 5), team(2, ['Cy', 'Di'], 4)]} />)
    const card = screen.getByRole('region', { name: 'Court 2 results' })
    expect(within(card).getByText('Won · 3rd overall')).toBeInTheDocument()
    expect(within(card).getByText('Lost · 4th overall')).toBeInTheDocument()
    expect(within(card).getAllByText('pts')).toHaveLength(2)
  })

  it('labels the top court', () => {
    render(<CourtResultCard courtNumber={1} teams={[team(1, ['Ann', 'Bo'], 6)]} />)
    expect(screen.getByRole('heading', { name: 'Court 1 (top)' })).toBeInTheDocument()
  })
})
