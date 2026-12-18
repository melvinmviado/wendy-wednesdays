import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { createDemoRsvpApi } from '../../data/rsvpDemo'
import { resetDeviceMemory } from '../../data/rsvpDevice'
import type { PlayerScore } from '../../types/leaderboard'
import type { RsvpApi } from '../../types/rsvp'
import { AdminRsvpList } from './AdminRsvpList'

const players: PlayerScore[] = Array.from({ length: 30 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, weeksPlayed: 0, totalPoints: 0 }))
let api: RsvpApi
const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(new Date('2026-11-24T15:00:00Z')) // Tue 10 AM Toronto, open for Wed Nov 25
  localStorage.clear()
  resetDeviceMemory()
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  api = createDemoRsvpApi({ now: () => new Date(), players: () => players })
})
afterEach(() => vi.useRealTimers())

describe('AdminRsvpList', () => {
  it('finds a name and keeps its real place in line', async () => {
    render(<AdminRsvpList players={players} api={api} />)
    await settle()
    expect(screen.queryByText(/Admin override/)).not.toBeInTheDocument()
    await act(async () => { fireEvent.change(screen.getByLabelText('Find a name on the list'), { target: { value: 'player 3' } }) })
    const matches = screen.getByRole('list', { name: 'Matching names' })
    expect(within(matches).getByText('Player 3')).toBeInTheDocument()
    expect(within(matches).getByText(/^In #\d+$/)).toBeInTheDocument()
    expect(within(matches).queryByText('Player 1')).not.toBeInTheDocument()
  })

  it('on a Fixed Pairing Night, points to the teams instead of offering individual adds', async () => {
    render(<AdminRsvpList players={players} api={api} pairNightDates={['2026-11-25']} />)
    await settle()
    expect(screen.getByText(/is a Fixed Pairing Night: add teams in Fixed Pairing teams above/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add player/ })).not.toBeInTheDocument()
    // The outcome regions stay, so a failed removal of a stray row is still reported (RV-E-06)
    expect(screen.getByText(/is a Fixed Pairing Night/).closest('div')!.querySelector('[role="alert"]')).not.toBeNull()
  })

  it('labels the tools as an admin override after the cutoff', async () => {
    vi.setSystemTime(new Date('2026-11-25T02:00:00Z')) // Tue 9 PM Toronto: closed to players
    render(<AdminRsvpList players={players} api={api} />)
    await settle()
    expect(screen.getByText('Admin override: RSVPs are closed for players.')).toBeInTheDocument()
    expect(screen.getByText(/^Closed to players\. You can still change the list/)).toBeInTheDocument()
    expect(screen.queryByText('RSVPs closed')).toBeNull()
    expect(screen.getByRole('button', { name: /Add player/ })).toBeEnabled()
  })

  it('says re-added players go to the back of the line before removing', async () => {
    render(<AdminRsvpList players={players} api={api} />)
    await settle()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Remove Player 1 from the list' })) })
    expect(screen.getByText(/If they're added again, they go to the back of the line/)).toBeInTheDocument()
  })
})
