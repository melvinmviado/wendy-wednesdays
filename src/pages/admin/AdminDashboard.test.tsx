import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { PairNight } from '../../types/pairs'

const m = vi.hoisted(() => ({
  rsvp: {} as Record<string, unknown>,
  pairs: { nights: [] as unknown[], loading: false, error: null as unknown },
  board: vi.fn(),
  scores: vi.fn(),
  requests: [] as unknown[],
}))

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ isConfigured: true }) }))
vi.mock('../../hooks/useEventSettings', () => ({ useEventSettings: () => ({ settings: null }) }))
vi.mock('../../hooks/useRsvp', () => ({ useRsvp: () => m.rsvp }))
vi.mock('../../hooks/usePairNights', () => ({ usePairNights: () => m.pairs }))
vi.mock('../../lib/courtSettings', () => ({ courtAssignmentsApi: { load: m.board } }))
vi.mock('../../data/scores', () => ({ loadAttendedScores: m.scores }))
vi.mock('./adminContext', () => ({
  useAdminContext: () => ({ claimQueue: { unavailable: false, requests: m.requests }, toasts: { push: vi.fn() } }),
}))

import { AdminDashboard } from './AdminDashboard'

const NOW = new Date('2026-12-21T17:00:00Z') // Mon Dec 21, noon in Toronto
const night = (date: string, teamCount: number): PairNight => ({
  sessionDate: date,
  format: 'fixed_pairs',
  countsForLeaderboard: false,
  capacity: 12,
  timezone: 'America/Toronto',
  eventStartAt: new Date(`${nextDay(date)}T01:00:00Z`), // Wed 8 PM Toronto
  eventEndAt: new Date(`${nextDay(date)}T03:00:00Z`),
  registrationOpenAt: null,
  registrationCutoffAt: new Date(`${date}T01:00:00Z`),
  teamCount,
})
function nextDay(date: string) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

const rsvpFor = (sessionDate: string, over: Record<string, unknown> = {}) => ({
  loading: false,
  unavailable: false,
  error: null,
  now: NOW,
  sessionDate,
  phase: 'open',
  inCount: 0,
  waitlistCount: 0,
  capacity: 24,
  cutoffAt: new Date(`${sessionDate}T01:00:00Z`), // Tue 8 PM Toronto, the evening before
  ...over,
})

const renderDashboard = () =>
  render(
    <MemoryRouter>
      <AdminDashboard />
    </MemoryRouter>,
  )
const line = (id: string) => screen.findByTestId(`glance-${id}`)

beforeEach(() => {
  m.pairs = { nights: [], loading: false, error: null }
  m.requests = []
  m.board.mockReset().mockResolvedValue({ ok: true, data: { settings: null, inherited: false, meta: null } })
  m.scores.mockReset().mockResolvedValue([])
})

describe('AdminDashboard "At a glance"', () => {
  it('on a Fixed Pairing Night counts teams, not "0/24 in", and skips the court board', async () => {
    m.rsvp = rsvpFor('2026-12-23')
    m.pairs.nights = [night('2026-12-23', 7), night('2026-12-30', 3)]
    renderDashboard()

    const run = await line('run')
    expect(run).toHaveTextContent('Wed, Dec 23 · Fixed Pairing Night')
    expect(run).toHaveTextContent('7/12 teams')
    expect(run.querySelector('a')).toHaveAttribute('href', '/admin/event')
    expect(await line('pairs')).toHaveTextContent('Wed, Dec 30 · 3/12 teams')
    expect(await line('courts')).toHaveTextContent('None on a Fixed Pairing Night')
    expect(m.board).not.toHaveBeenCalled()

    const cards = within(screen.getByRole('list', { name: 'Admin tasks' }))
    expect(cards.getByText('7/12 teams')).toBeInTheDocument()
    expect(cards.queryByText(/\/24 in/)).not.toBeInTheDocument()
  })

  it('on a regular night shows counts, the cutoff, a draft board and the last recorded week', async () => {
    m.rsvp = rsvpFor('2027-01-06', { inCount: 20, waitlistCount: 2, phase: 'locked', cutoffAt: new Date('2026-12-21T01:00:00Z') })
    m.board.mockResolvedValue({ ok: true, data: { settings: null, inherited: false, meta: { state: 'draft', generatedAt: null, publishedAt: null, manuallyEdited: false } } })
    m.scores.mockResolvedValue([3, 5, 5, 1].map((weekNumber) => ({ weekNumber })))
    renderDashboard()

    const run = await line('run')
    expect(run).toHaveTextContent('Wed, Jan 6 · RSVPs closed')
    expect(run).toHaveTextContent('20/24 in · 2 on the waitlist · cutoff passed')
    const courts = await screen.findByText('Draft: not published yet')
    expect(courts.closest('a')).toHaveAttribute('href', '/admin/courts')
    expect(m.board).toHaveBeenCalledWith('2027-01-06')
    expect(await screen.findByText('Last recorded: Week 5')).toBeInTheDocument()
    expect(screen.getByText('3 of 8 weeks recorded')).toBeInTheDocument()
    expect(screen.queryByTestId('glance-pairs')).not.toBeInTheDocument()

    const cards = within(screen.getByRole('list', { name: 'Admin tasks' }))
    expect(cards.getByText('20/24 in')).toBeInTheDocument()
    expect(cards.getByText('Draft')).toBeInTheDocument()
  })

  it('shows each line loading or failing on its own, and the cards regardless', async () => {
    m.rsvp = rsvpFor('2027-01-06', { cutoffAt: new Date('2027-01-06T01:00:00Z') })
    m.board.mockResolvedValue({ ok: false, error: { code: 'NETWORK', message: "Can't reach the server." } })
    m.scores.mockReturnValue(new Promise(() => {})) // never settles
    renderDashboard()
    expect(await screen.findByText("Couldn't check the court board")).toBeInTheDocument()
    expect(screen.getByText('Checking recorded weeks…')).toBeInTheDocument()
    expect(screen.getByText(/cutoff in \d+ d/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Admin tasks' })).toBeInTheDocument()
  })

  it('links the claims badge straight to the Claims section', async () => {
    m.rsvp = rsvpFor('2027-01-06')
    m.requests = [{ id: 'r1' }, { id: 'r2' }]
    renderDashboard()
    const cards = within(screen.getByRole('list', { name: 'Admin tasks' }))
    expect(cards.getByRole('link', { name: /Players/ })).toHaveAttribute('href', '/admin/players#claims-heading')
    expect(cards.getByText('2 pending')).toBeInTheDocument()
    await line('run')
  })
})
