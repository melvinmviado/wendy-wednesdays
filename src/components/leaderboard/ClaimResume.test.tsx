import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DemoAuthProvider } from '@/context/DemoAuthProvider'
import type { PlayerScore } from '@/types/leaderboard'
import { peekClaimIntent } from '@/utils/claimIntent'
import { LeaderboardView } from './LeaderboardView'

const players: PlayerScore[] = [
  { id: 'p1', name: 'Ada', weeksPlayed: 2, totalPoints: 12 },
  { id: 'p2', name: 'Bo', weeksPlayed: 2, totalPoints: 9 },
]

const view = (canClaim: boolean, onSignIn = () => {}) => (
  <DemoAuthProvider>
    <LeaderboardView
      players={players}
      movement={new Map()}
      loading={false}
      loaded
      error={null}
      isAdmin={false}
      isConfigured
      canClaim={canClaim}
      onRefresh={() => {}}
      onResetDemo={() => {}}
      onRecordWeek={() => {}}
      onOpenWeek={() => {}}
      onSignIn={onSignIn}
    />
  </DemoAuthProvider>
)

beforeEach(() => sessionStorage.clear())

describe('claiming a player after signing in', () => {
  it('remembers the player, then reopens their sheet once signed in', async () => {
    const user = userEvent.setup()
    const onSignIn = vi.fn()
    const { rerender } = render(view(false, onSignIn))

    await user.click(screen.getByRole('button', { name: /^Bo, / }))
    await user.click(await screen.findByRole('button', { name: /Sign in to claim this player/ }))
    expect(onSignIn).toHaveBeenCalledOnce()
    expect(peekClaimIntent()).toEqual({ playerId: 'p2', playerName: 'Bo' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    rerender(view(true, onSignIn))
    expect(await screen.findByRole('dialog', { name: /Bo/ })).toBeInTheDocument()
    // Signed in: no sign-in footer
    expect(screen.queryByRole('button', { name: /Sign in to claim/ })).toBeNull()
  })

  it('drops the intent when the reopened sheet is closed', async () => {
    const user = userEvent.setup()
    sessionStorage.setItem('wendy_claim_intent', JSON.stringify({ playerId: 'p1', playerName: 'Ada' }))
    render(view(true))
    expect(await screen.findByRole('dialog', { name: /Ada/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(peekClaimIntent()).toBeNull()
  })

  it('forgets a player who is no longer on the board', () => {
    sessionStorage.setItem('wendy_claim_intent', JSON.stringify({ playerId: 'gone', playerName: 'Cy' }))
    render(view(true))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(peekClaimIntent()).toBeNull()
  })
})
