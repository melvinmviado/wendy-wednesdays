import type { AdminContext } from './adminContext'
import type { AdminTask } from './adminTasks'
import { sessionPairNight, type TonightInput } from './tonightStatus'

export interface AdminBadge {
  text: string
  /** action = needs doing (brand red); neutral = a plain count. */
  tone: 'action' | 'neutral'
}

/** Short status for each dashboard card; a card with nothing worth showing has no entry. Pure. */
export function adminBadges(claimQueue: Pick<AdminContext['claimQueue'], 'unavailable' | 'requests'>, status: TonightInput): Partial<Record<AdminTask['id'], AdminBadge>> {
  const badges: Partial<Record<AdminTask['id'], AdminBadge>> = {}
  const { rsvp, board } = status
  const pair = sessionPairNight(status)
  // On a Fixed Pairing Night individual RSVPs are refused: count teams instead of "0/24 in".
  if (pair) badges.event = { text: `${pair.teamCount}/${pair.capacity} teams`, tone: 'neutral' }
  else if (!rsvp.unavailable && !rsvp.loading && !status.pairNights.loading && rsvp.capacity !== null) {
    badges.event = { text: `${rsvp.inCount}/${rsvp.capacity} in`, tone: 'neutral' }
  }
  if (!claimQueue.unavailable && claimQueue.requests.length > 0) badges.players = { text: `${claimQueue.requests.length} pending`, tone: 'action' }
  if (!pair && board.state === 'draft') badges.courts = { text: 'Draft', tone: 'action' }
  return badges
}
