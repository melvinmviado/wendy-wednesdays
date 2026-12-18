/**
 * "I tapped Claim on this player, then had to sign in." Kept in sessionStorage so it survives the
 * email-link and Google round trips (same tab), and cleared once the claim box has reopened.
 * On a shared device it must not carry over to the next person, so it is also cleared on sign-out
 * and when the sign-in dialog closes with no sign-in under way, and it expires after
 * CLAIM_INTENT_TTL_MS.
 */
export interface ClaimIntent {
  playerId: string
  playerName: string
}

const KEY = 'wendy_claim_intent'

/** 30 minutes: long enough to fetch an email link, short enough not to greet the next person. */
export const CLAIM_INTENT_TTL_MS = 30 * 60 * 1000

const store = (): Storage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null // storage blocked (private mode, sandboxed frame)
  }
}

export function rememberClaimIntent(intent: ClaimIntent, now: number = Date.now()): void {
  try {
    store()?.setItem(KEY, JSON.stringify({ ...intent, savedAt: now }))
  } catch {
    // quota or blocked: the flow still works, it just won't resume
  }
}

/** The intent, or null when there is none, it can't be read, or it is older than the TTL (then it is removed). */
export function peekClaimIntent(now: number = Date.now()): ClaimIntent | null {
  try {
    const raw = store()?.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<ClaimIntent> & { savedAt?: unknown }
    const fresh = typeof v.savedAt === 'number' && now >= v.savedAt && now - v.savedAt < CLAIM_INTENT_TTL_MS
    if (!fresh || typeof v.playerId !== 'string' || typeof v.playerName !== 'string') {
      clearClaimIntent()
      return null
    }
    return { playerId: v.playerId, playerName: v.playerName }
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
