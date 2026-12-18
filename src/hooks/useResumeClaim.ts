import { useEffect, useRef } from 'react'
import type { PlayerScore } from '@/types/leaderboard'
import type { SelectedPlayer } from '@/components/PlayerStatsModal'
import { rankPlayers } from '@/utils/ranking'
import { clearClaimIntent, peekClaimIntent } from '@/utils/claimIntent'

/**
 * After "Sign in to claim this player" and a successful sign-in, reopens that player's sheet once,
 * so its ClaimSection can open the form (and clear the intent). A player who is no longer on the
 * board drops the intent.
 */
export function useResumeClaim(players: PlayerScore[], canClaim: boolean, open: (selected: SelectedPlayer) => void) {
  const resumed = useRef<string | null>(null)
  useEffect(() => {
    if (!canClaim || players.length === 0) return
    const intent = peekClaimIntent()
    if (!intent || resumed.current === intent.playerId) return
    const hit = rankPlayers(players).find((p) => p.id === intent.playerId)
    if (!hit) {
      clearClaimIntent()
      return
    }
    resumed.current = intent.playerId
    open({ player: hit, rank: hit.rank, tied: hit.tied })
  }, [canClaim, players, open])
}
