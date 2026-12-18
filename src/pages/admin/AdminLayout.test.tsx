import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { AppRoutes } from '../../AppRoutes'
import { AuthContext } from '../../context/authContextInstance'
import type { AuthContextValue } from '../../types/auth'

// App is the leaderboard home; the guard tests only need to know it was reached.
vi.mock('../../App', () => ({ default: () => <p>Leaderboard home</p> }))
vi.mock('../../components/admin/EventSettingsPanel', () => ({ EventSettingsPanel: () => <p>Settings panel</p> }))
vi.mock('../../hooks/useRsvp', () => ({ useRsvp: () => ({ unavailable: false, loading: false, capacity: 12, inCount: 5 }) }))
vi.mock('../../hooks/useEventSettings', () => ({ useEventSettings: () => ({ settings: null }) }))
vi.mock('../../components/rsvp/AdminRsvpList', () => ({ AdminRsvpList: () => <p>RSVP list</p> }))
vi.mock('../../components/WeeklyEntryScreen', () => ({ WeeklyEntryScreen: () => <p>Weekly entry</p> }))

const auth = (over: Partial<AuthContextValue>): AuthContextValue =>
  ({ isAdmin: false, loading: false, isSignedIn: false, isConfigured: false, ...over }) as AuthContextValue

// Admin pages are lazy-loaded route chunks (AppRoutes.tsx), so each test waits for its first element.
// The first wait pays for transforming the chunk cold (about 0.5 s alone), which can pass the
// default 1 s when the whole suite runs in parallel: give lazy routes more room.
const LAZY = { timeout: 5000 }
const renderAt = (path: string, value: AuthContextValue) =>
  render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthContext.Provider>,
  )

describe('admin guard', () => {
  it.each(['/admin', '/admin/event', '/admin/players', '/admin/courts', '/admin/setup', '/admin/results', '/admin/events', '/admin/claims', '/admin/nope'])(
    'sends a non-admin from %s back to the leaderboard',
    async (path) => {
      renderAt(path, auth({ isAdmin: false }))
      expect(await screen.findByText('Leaderboard home', undefined, LAZY)).toBeInTheDocument()
      expect(screen.queryByText('Admin only')).not.toBeInTheDocument()
    },
  )

  it('waits for the role check instead of redirecting or showing admin content', async () => {
    renderAt('/admin/events', auth({ isAdmin: true, loading: true }))
    expect(await screen.findByText(/Checking access/, undefined, LAZY)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Checking access')
    expect(screen.queryByText('Leaderboard home')).not.toBeInTheDocument()
    expect(screen.queryByText('Settings panel')).not.toBeInTheDocument()
  })
})

describe('admin pages', () => {
  const admin = auth({ isAdmin: true })

  it('dashboard lists the groups as links, with live badges', async () => {
    renderAt('/admin', admin)
    expect(await screen.findByRole('heading', { name: 'Admin dashboard' }, LAZY)).toBeInTheDocument()
    const cards = within(screen.getByRole('list', { name: 'Admin tasks' }))
    expect(cards.getByRole('link', { name: /Weekly event/ })).toHaveAttribute('href', '/admin/event')
    expect(cards.getByRole('link', { name: /Players/ })).toHaveAttribute('href', '/admin/players')
    expect(cards.getByRole('link', { name: /Court assignments/ })).toHaveAttribute('href', '/admin/courts')
    expect(cards.getByRole('link', { name: /Event setup/ })).toHaveAttribute('href', '/admin/setup')
    expect(await cards.findByText('5/12 in')).toBeInTheDocument() // once the pair nights have loaded
    expect(screen.getByRole('heading', { name: 'At a glance' })).toBeInTheDocument()
  })

  it.each([
    ['/admin', 'Admin dashboard', 'Dashboard'],
    ['/admin/event', 'Weekly event', 'Weekly event'],
    ['/admin/players', 'Players', 'Players'],
    ['/admin/courts', 'Court assignments', 'Courts'],
    ['/admin/setup', 'Event setup', 'Setup'],
    ['/admin/results', 'Enter weekly results', 'Weekly event'],
    ['/admin/events', 'Event dates & RSVP', 'Setup'],
    ['/admin/claims', 'Player name claims', 'Players'],
  ])('%s is titled "%s" and marks %s as the current section', async (path, title, section) => {
    renderAt(path, admin)
    expect(await screen.findByRole('heading', { level: 1, name: title }, LAZY)).toBeInTheDocument()
    expect(document.title).toBe(`${title} · Admin · Wendy Wednesdays`)
    const nav = within(screen.getByRole('navigation', { name: 'Admin sections' }))
    expect(nav.getAllByRole('link').map((l) => l.textContent)).toEqual(['Dashboard', 'Weekly event', 'Players', 'Courts', 'Setup'])
    const current = nav.getAllByRole('link').filter((l) => l.getAttribute('aria-current') === 'page')
    expect(current.map((l) => l.textContent)).toEqual([section])
    expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/admin')
  })

  it.each([
    ['/admin/event', 'RSVP list'],
    ['/admin/setup', 'Settings panel'],
    ['/admin/results', 'Weekly entry'],
    ['/admin/events', 'Settings panel'],
  ])('%s renders its task under the shared header', async (path, body) => {
    renderAt(path, admin)
    expect(await screen.findByText(body, undefined, LAZY)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Leaderboard/ })).toHaveAttribute('href', '/')
  })

  it('moves focus to the new page heading on navigation, not on the first load', async () => {
    renderAt('/admin', admin)
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Admin dashboard' }, LAZY)
    expect(h1).not.toHaveFocus()
    const nav = within(screen.getByRole('navigation', { name: 'Admin sections' }))
    await userEvent.click(nav.getByRole('link', { name: 'Setup' }))
    expect(await screen.findByText('Settings panel', undefined, LAZY)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Event setup' })).toHaveFocus())
  })

  it('shows a not-found state for an unknown admin path', async () => {
    renderAt('/admin/nope', admin)
    expect(await screen.findByText(/no admin page at this address/i, undefined, LAZY)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the admin dashboard' })).toHaveAttribute('href', '/admin')
    expect(document.title).toBe('Page not found · Admin · Wendy Wednesdays')
  })
})
