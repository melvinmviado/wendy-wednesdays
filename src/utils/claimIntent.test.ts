import { beforeEach, describe, expect, it } from 'vitest'
import { CLAIM_INTENT_TTL_MS, clearClaimIntent, peekClaimIntent, rememberClaimIntent } from './claimIntent'

const ada = { playerId: 'p1', playerName: 'Ada' }

beforeEach(() => sessionStorage.clear())

describe('claim intent (RV-P-02)', () => {
  it('is kept until cleared', () => {
    rememberClaimIntent(ada, 1_000)
    expect(peekClaimIntent(1_000 + 60_000)).toEqual(ada)
    clearClaimIntent()
    expect(peekClaimIntent()).toBeNull()
  })

  it('expires after the TTL and is then removed', () => {
    rememberClaimIntent(ada, 1_000)
    expect(peekClaimIntent(1_000 + CLAIM_INTENT_TTL_MS)).toBeNull()
    expect(sessionStorage.getItem('wendy_claim_intent')).toBeNull()
  })

  it('drops an entry with no time (stored by an older version) or a time in the future', () => {
    sessionStorage.setItem('wendy_claim_intent', JSON.stringify(ada))
    expect(peekClaimIntent()).toBeNull()
    rememberClaimIntent(ada, 5_000)
    expect(peekClaimIntent(1_000)).toBeNull()
  })
})
