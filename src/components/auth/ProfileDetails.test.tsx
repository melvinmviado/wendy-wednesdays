import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { MyClaim } from '../../types/claims'

const m = vi.hoisted(() => ({
  auth: { user: { id: 'u1', email: 'ada@example.com', is_anonymous: false }, isAdmin: false, isConfigured: true },
  fetchMyClaim: vi.fn(),
}))
vi.mock('../../context/AuthContext', () => ({ useAuth: () => m.auth }))
vi.mock('../../data/claims', async (orig) => ({ ...(await orig<typeof import('../../data/claims')>()), fetchMyClaim: m.fetchMyClaim }))

import { ProfileDetails } from './ProfileDetails'

const req = (status: 'pending' | 'approved' | 'rejected') => ({ id: 'r', playerId: 'p1', playerName: 'Jane D.', status, createdAt: 'x' })

beforeEach(() => {
  m.auth.isConfigured = true
  m.fetchMyClaim.mockReset()
})

describe('ProfileDetails: leaderboard link', () => {
  it.each<[string, MyClaim, RegExp]>([
    ['none', { linkedPlayer: null, latest: null }, /Not linked yet: find your name on the leaderboard/],
    ['pending', { linkedPlayer: null, latest: req('pending') }, /Request for Jane D. is waiting for an admin/],
    ['declined', { linkedPlayer: null, latest: req('rejected') }, /Your request for Jane D. was declined/],
    ['approved', { linkedPlayer: { id: 'p1', name: 'Jane D.' }, latest: req('approved') }, /Linked to Jane D./],
  ])('%s', async (_name, my, text) => {
    m.fetchMyClaim.mockResolvedValue(my)
    render(<ProfileDetails />)
    expect(screen.getByText('Checking…')).toBeInTheDocument()
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(m.fetchMyClaim).toHaveBeenCalledWith('u1')
  })

  it('offers a retry when the check fails', async () => {
    m.fetchMyClaim.mockRejectedValue(new Error('boom'))
    render(<ProfileDetails />)
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('has no leaderboard row in demo mode', () => {
    m.auth.isConfigured = false
    render(<ProfileDetails />)
    expect(screen.queryByText('Leaderboard')).not.toBeInTheDocument()
    expect(m.fetchMyClaim).not.toHaveBeenCalled()
  })
})
