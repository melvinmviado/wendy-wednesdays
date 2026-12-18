import { describe, expect, it } from 'vitest'
import type { OwnClaimRequest } from '../types/claims'
import { summarizeMyClaim } from './claimSummary'

const req = (status: OwnClaimRequest['status']): OwnClaimRequest => ({ id: 'r1', playerId: 'p1', playerName: 'Jane D.', status, createdAt: '2026-12-01T00:00:00Z' })

describe('summarizeMyClaim', () => {
  it('none / pending / declined / approved (linked)', () => {
    expect(summarizeMyClaim({ linkedPlayer: null, latest: null })).toMatchObject({ tone: 'none', text: expect.stringContaining('This is me') })
    expect(summarizeMyClaim({ linkedPlayer: null, latest: req('pending') })).toEqual({ tone: 'pending', text: 'Request for Jane D. is waiting for an admin' })
    expect(summarizeMyClaim({ linkedPlayer: null, latest: req('rejected') })).toMatchObject({ tone: 'declined', text: expect.stringContaining('Jane D. was declined') })
    expect(summarizeMyClaim({ linkedPlayer: { id: 'p1', name: 'Jane D.' }, latest: req('approved') })).toEqual({ tone: 'linked', text: 'Linked to Jane D.' })
  })
  it('an approved claim that was unlinked since reads as not linked', () => {
    expect(summarizeMyClaim({ linkedPlayer: null, latest: req('approved') }).tone).toBe('none')
  })
})
