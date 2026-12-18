import type { MyClaim } from '../types/claims'

export type ClaimSummaryTone = 'linked' | 'pending' | 'declined' | 'none'

export interface ClaimSummary {
  tone: ClaimSummaryTone
  text: string
}

/**
 * The profile's "Player" line: which leaderboard player the account is linked to, or where the
 * latest claim stands. An approved claim shows as linked (approval is what sets players.user_id).
 */
export function summarizeMyClaim(my: MyClaim): ClaimSummary {
  if (my.linkedPlayer) return { tone: 'linked', text: `Linked to ${my.linkedPlayer.name}` }
  const latest = my.latest
  if (latest?.status === 'pending') return { tone: 'pending', text: `Request for ${latest.playerName} is waiting for an admin` }
  if (latest?.status === 'rejected') {
    return { tone: 'declined', text: `Your request for ${latest.playerName} was declined. Ask an admin in the group chat, or claim another player.` }
  }
  // 'approved' with no linked player: an admin unlinked it since.
  return { tone: 'none', text: 'Not linked yet: find your name on the leaderboard and tap "This is me".' }
}
