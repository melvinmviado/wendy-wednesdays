import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ClaimQueue } from '../../hooks/useClaimQueue'
import { rememberClaimIntent } from '../../utils/claimIntent'

const m = vi.hoisted(() => ({
  auth: { user: { id: 'u1', is_anonymous: false } as { id: string; is_anonymous: boolean } | null, isSignedIn: true, isConfigured: true },
  fetchMyClaim: vi.fn(),
  fetchPlayerOwner: vi.fn(),
  submitClaim: vi.fn(),
}))

vi.mock('../../context/AuthContext', () => ({ useAuth: () => m.auth }))
vi.mock('../../data/claims', async (orig) => ({
  ...(await orig<typeof import('../../data/claims')>()),
  fetchMyClaim: m.fetchMyClaim,
  fetchPlayerOwner: m.fetchPlayerOwner,
  submitClaim: m.submitClaim,
}))

import { ClaimSection } from './ClaimSection'
import { ClaimRequestsPanel } from './ClaimRequestsPanel'

const empty = { linkedPlayer: null, latest: null }

beforeEach(() => {
  sessionStorage.clear()
  m.auth.user = { id: 'u1', is_anonymous: false }
  m.auth.isSignedIn = true
  m.auth.isConfigured = true
  m.fetchMyClaim.mockReset().mockResolvedValue(empty)
  m.fetchPlayerOwner.mockReset().mockResolvedValue(null)
  m.submitClaim.mockReset().mockResolvedValue(undefined)
})

describe('ClaimSection', () => {
  it('sends a request, then shows it as waiting', async () => {
    const user = userEvent.setup()
    render(<ClaimSection playerId="p1" playerName="Ada" />)
    await user.click(await screen.findByRole('button', { name: 'This is me' }))
    await user.type(screen.getByLabelText(/message for the admin/i), 'court 2')
    m.fetchMyClaim.mockResolvedValue({ linkedPlayer: null, latest: { id: 'r', playerId: 'p1', playerName: 'Ada', status: 'pending', createdAt: 'x' } })
    await user.click(screen.getByRole('button', { name: 'Send request' }))
    expect(m.submitClaim).toHaveBeenCalledWith('p1', 'u1', 'court 2')
    expect(await screen.findByRole('status')).toHaveTextContent('Request sent. An admin will review it.')
    expect(screen.getByText(/Picked the wrong player\?/)).toBeInTheDocument()
  })

  it('reopens the claim form by itself after signing in to claim this player', async () => {
    rememberClaimIntent({ playerId: 'p1', playerName: 'Ada' })
    render(<ClaimSection playerId="p1" playerName="Ada" />)
    expect(await screen.findByLabelText(/message for the admin/i)).toHaveFocus()
    expect(sessionStorage.getItem('wendy_claim_intent')).toBeNull()
  })

  it('shows nothing while checking, and a counter for the message', async () => {
    const user = userEvent.setup()
    const { container } = render(<ClaimSection playerId="p1" playerName="Ada" />)
    expect(container).toBeEmptyDOMElement()
    await user.click(await screen.findByRole('button', { name: 'This is me' }))
    await user.type(screen.getByLabelText(/message for the admin/i), 'hi')
    expect(screen.getByLabelText(/message for the admin/i)).toHaveAccessibleDescription('2/500')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'This is me' })).toHaveFocus()
  })

  it('shows the database refusal in plain words and stays open', async () => {
    const user = userEvent.setup()
    m.submitClaim.mockRejectedValue({ code: '23505', message: 'x "claim_requests_one_pending_per_player"' })
    render(<ClaimSection playerId="p1" playerName="Ada" />)
    await user.click(await screen.findByRole('button', { name: 'This is me' }))
    await user.click(screen.getByRole('button', { name: 'Send request' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/already asked to claim this player/)
    expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled()
  })

  it('offers "Request again" after a decline', async () => {
    m.fetchMyClaim.mockResolvedValue({ linkedPlayer: null, latest: { id: 'r', playerId: 'p1', playerName: 'Ada', status: 'rejected', createdAt: 'x' } })
    render(<ClaimSection playerId="p1" playerName="Ada" />)
    expect(await screen.findByText(/declined your last request/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Request again' })).toBeInTheDocument()
  })

  it('says "This is you" on your own player', async () => {
    m.fetchPlayerOwner.mockResolvedValue('u1')
    render(<ClaimSection playerId="p1" playerName="Ada" />)
    expect(await screen.findByText('This is you')).toBeInTheDocument()
  })

  it.each([
    ['someone else owns the player', () => m.fetchPlayerOwner.mockResolvedValue('u2')],
    ['you already have a player', () => m.fetchMyClaim.mockResolvedValue({ linkedPlayer: { id: 'p9', name: 'Me' }, latest: null })],
  ])('renders nothing when %s', async (_n, arrange) => {
    arrange()
    const { container } = render(<ClaimSection playerId="p1" playerName="Ada" />)
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    ['signed out', () => { m.auth.isSignedIn = false; m.auth.user = null }],
    ['an anonymous session', () => { m.auth.user = { id: 'u1', is_anonymous: true } }],
    ['demo mode', () => { m.auth.isConfigured = false }],
  ])('renders nothing and makes no requests when %s', (_n, arrange) => {
    arrange()
    const { container } = render(<ClaimSection playerId="p1" playerName="Ada" />)
    expect(container).toBeEmptyDOMElement()
    expect(m.fetchMyClaim).not.toHaveBeenCalled()
  })

  it('stays hidden (no error) when the claims migration is not applied', async () => {
    m.fetchMyClaim.mockRejectedValue({ code: 'PGRST205', message: 'no table' })
    const { container } = render(<ClaimSection playerId="p1" playerName="Ada" />)
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    expect(container).toBeEmptyDOMElement()
  })

  it('shows an error with a retry for any other failure', async () => {
    m.fetchMyClaim.mockRejectedValueOnce(new Error('network down'))
    render(<ClaimSection playerId="p1" playerName="Ada" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('network down')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'This is me' })).toBeInTheDocument()
  })
})

const ada = { id: 'r1', playerId: 'p1', playerName: 'Ada', userId: 'u2', requesterName: 'Ada L', requesterEmail: 'ada@example.com', message: 'court 2', createdAt: '2026-01-02T00:00:00Z' }

const queue = (over: Partial<ClaimQueue> = {}): ClaimQueue => ({
  enabled: true,
  requests: [ada],
  linked: [{ playerId: 'p5', playerName: 'Grace', userId: 'u5', userName: 'Grace H' }],
  loading: false,
  loaded: true,
  error: null,
  actionError: null,
  busyId: null,
  unavailable: false,
  reload: vi.fn().mockResolvedValue(undefined),
  approve: vi.fn().mockResolvedValue({ ok: true }),
  reject: vi.fn().mockResolvedValue({ ok: true }),
  unlink: vi.fn().mockResolvedValue({ ok: true }),
  ...over,
})

describe('ClaimRequestsPanel', () => {
  it('lists requests with their message, approves by id and says so', async () => {
    const q = queue()
    const toast = vi.fn()
    const user = userEvent.setup()
    render(<ClaimRequestsPanel queue={q} toast={toast} />)
    expect(screen.getByText('"court 2"')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ada@example.com' })).toHaveAttribute('href', 'mailto:ada@example.com')
    await user.click(screen.getByRole('button', { name: /approve ada l for ada/i }))
    expect(q.approve).toHaveBeenCalledWith('r1')
    expect(toast).toHaveBeenCalledWith('success', 'Linked Ada L to Ada.')
  })

  it('asks before rejecting, says the 7-day wait, and Keep puts focus back on Reject', async () => {
    const q = queue()
    const user = userEvent.setup()
    render(<ClaimRequestsPanel queue={q} />)
    const reject = screen.getByRole('button', { name: /^reject ada l for ada/i })
    await user.click(reject)
    expect(q.reject).not.toHaveBeenCalled()
    expect(screen.getByText(/They can't ask again for 7 days/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reject request ada l for ada/i })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Keep request' }))
    expect(screen.getByRole('button', { name: /^reject ada l for ada/i })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: /^reject ada l for ada/i }))
    await user.click(screen.getByRole('button', { name: /reject request ada l for ada/i }))
    expect(q.reject).toHaveBeenCalledWith('r1')
  })

  it('moves focus to the next request after one is handled, or to the heading when none are left', async () => {
    const bo = { ...ada, id: 'r2', playerId: 'p2', playerName: 'Bo', requesterName: 'Bo K' }
    const q = queue({ requests: [ada, bo] })
    const user = userEvent.setup()
    const { rerender } = render(<ClaimRequestsPanel queue={q} />)
    // The approve resolves after the list has been re-read without Ada's request.
    vi.mocked(q.approve).mockImplementationOnce(async () => {
      rerender(<ClaimRequestsPanel queue={{ ...q, requests: [bo] }} />)
      return { ok: true }
    })
    await user.click(screen.getByRole('button', { name: /approve ada l for ada/i }))
    await waitFor(() => expect(screen.getByText('Bo K', { selector: 'strong' }).closest('[tabindex="-1"]')).toHaveFocus())

    const q2 = { ...q, requests: [bo] }
    vi.mocked(q2.approve).mockImplementationOnce(async () => {
      rerender(<ClaimRequestsPanel queue={{ ...q2, requests: [] }} />)
      return { ok: true }
    })
    rerender(<ClaimRequestsPanel queue={q2} />)
    await user.click(screen.getByRole('button', { name: /approve bo k for bo/i }))
    await waitFor(() => expect(screen.getByRole('heading', { name: /pending requests/i })).toHaveFocus())
  })

  it('groups competing requests and says approving one declines the others', () => {
    const rival = { ...ada, id: 'r3', requesterName: 'Ada Two' }
    render(<ClaimRequestsPanel queue={queue({ requests: [ada, rival] })} />)
    expect(screen.getByText(/2 people asked for/)).toHaveTextContent('2 people asked for Ada. Approving one declines the others.')
  })

  it('needs a second, labelled click to unlink; Keep link cancels', async () => {
    const q = queue()
    const toast = vi.fn()
    const user = userEvent.setup()
    render(<ClaimRequestsPanel queue={q} toast={toast} />)
    await user.click(screen.getByRole('button', { name: /unlink grace/i }))
    expect(q.unlink).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Unlink Grace' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Keep link' }))
    expect(q.unlink).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /unlink grace/i })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: /unlink grace/i }))
    await user.click(screen.getByRole('button', { name: 'Unlink Grace' }))
    expect(q.unlink).toHaveBeenCalledWith('p5')
    await waitFor(() => expect(toast).toHaveBeenCalledWith('success', 'Unlinked Grace from Grace H.'))
  })

  it('reports a failed action through the toast', async () => {
    const q = queue({ approve: vi.fn().mockResolvedValue({ ok: false, message: 'That request has already been handled.' }) })
    const toast = vi.fn()
    render(<ClaimRequestsPanel queue={q} toast={toast} />)
    await userEvent.click(screen.getByRole('button', { name: /approve ada l for ada/i }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('error', 'That request has already been handled.'))
  })

  it('disables every action while one is running', () => {
    render(<ClaimRequestsPanel queue={queue({ busyId: 'r1' })} />)
    for (const b of screen.getAllByRole('button', { name: /approve|reject|unlink/i })) expect(b).toBeDisabled()
  })

  it('says when claims are unavailable or in demo mode instead of showing empty lists', () => {
    const { rerender } = render(<ClaimRequestsPanel queue={queue({ unavailable: true, requests: [], linked: [] })} />)
    expect(screen.getByRole('status')).toHaveTextContent(/claims feature set up/)
    expect(screen.queryByText('No requests waiting.')).not.toBeInTheDocument()
    rerender(<ClaimRequestsPanel queue={queue({ enabled: false, requests: [], linked: [] })} />)
    expect(screen.getByRole('status')).toHaveTextContent(/demo mode/)
  })

  it('shows empty, loading, error and action-error states', async () => {
    const { rerender } = render(<ClaimRequestsPanel queue={queue({ requests: [], linked: [] })} />)
    expect(screen.getByText('No requests waiting.')).toBeInTheDocument()
    expect(screen.getByText(/no players are linked/i)).toBeInTheDocument()

    rerender(<ClaimRequestsPanel queue={queue({ requests: [], linked: [], loading: true })} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading claims')

    const q = queue({ error: 'Network down', loaded: false })
    rerender(<ClaimRequestsPanel queue={q} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Network down')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(q.reload).toHaveBeenCalled()

    rerender(<ClaimRequestsPanel queue={queue({ actionError: 'That request has already been handled.' })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('already been handled')
  })

  it('a failed refresh keeps the loaded lists and warns inline (RV-S-03)', async () => {
    const q = queue({ error: 'Network down' })
    render(<ClaimRequestsPanel queue={q} />)
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't refresh claims")
    expect(screen.getByRole('button', { name: /Approve/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Unlink/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(q.reload).toHaveBeenCalled()
  })
})
