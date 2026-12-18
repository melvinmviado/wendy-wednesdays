/**
 * "I tapped Claim on this player, then had to sign in." Kept in sessionStorage so it survives the
 * email-link and Google round trips (same tab), and cleared once the claim box has reopened.
 */
export interface ClaimIntent {
  playerId: string
  playerName: string
}

const KEY = 'wendy_claim_intent'

const store = (): Storage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null // storage blocked (private mode, sandboxed frame)
  }
}

export function rememberClaimIntent(intent: ClaimIntent): void {
  try {
    store()?.setItem(KEY, JSON.stringify(intent))
  } catch {
    // quota or blocked: the flow still works, it just won't resume
  }
}

export function peekClaimIntent(): ClaimIntent | null {
  try {
    const raw = store()?.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<ClaimIntent>
    return typeof v.playerId === 'string' && typeof v.playerName === 'string' ? { playerId: v.playerId, playerName: v.playerName } : null
  } catch {
    return null
  }
}

export function clearClaimIntent(): void {
  try {
    store()?.removeItem(KEY)
  } catch {
    // nothing to do
  }
}
