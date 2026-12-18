import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, type InitialEntry } from 'react-router'
import App from './App'
import { DemoAuthProvider } from './context/DemoAuthProvider'

let location = ''
let state: unknown = null
function Probe() {
  const loc = useLocation()
  location = `${loc.pathname}${loc.search}`
  state = loc.state
  return null
}

const renderHome = (entry: InitialEntry = '/') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <DemoAuthProvider>
        <App />
        <Probe />
      </DemoAuthProvider>
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  document.title = 'Wendy Wednesdays'
})

describe('home tabs', () => {
  it('follows the tabs pattern and keeps the tab in the URL', async () => {
    renderHome()
    const list = screen.getByRole('tablist', { name: 'Home sections' })
    const board = screen.getByRole('tab', { name: 'Leaderboard' })
    const results = screen.getByRole('tab', { name: 'Results' })
    expect(list).toContainElement(board)
    expect(board).toHaveAttribute('aria-selected', 'true')
    expect(board).toHaveAttribute('tabindex', '0')
    expect(results).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('tabpanel', { name: 'Leaderboard' })).toBeInTheDocument()
    expect(document.title).toBe('Leaderboard · Wendy Wednesdays')
    // aria-controls only names a panel that exists (RV-P-09)
    expect(document.getElementById(board.getAttribute('aria-controls')!)).not.toBeNull()
    expect(results).not.toHaveAttribute('aria-controls')

    board.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(results).toHaveFocus()
    expect(results).toHaveAttribute('aria-selected', 'true')
    expect(location).toBe('/?tab=results')
    expect(screen.getByRole('tabpanel', { name: 'Results' })).toBeInTheDocument()
    expect(document.title).toBe('Results · Wendy Wednesdays')

    await userEvent.keyboard('{Home}')
    expect(board).toHaveFocus()
    expect(location).toBe('/')
  })

  it('opens the tab and week named in the URL', () => {
    renderHome('/?tab=results&week=3')
    expect(screen.getByRole('tab', { name: 'Results' })).toHaveAttribute('aria-selected', 'true')
    expect(document.title).toBe('Week 3 results · Wendy Wednesdays')
  })

  it('ignores an unknown tab', () => {
    renderHome('/?tab=nope')
    expect(screen.getByRole('tab', { name: 'Leaderboard' })).toHaveAttribute('aria-selected', 'true')
  })

  it('has a skip link to the main content and the footer outside main', () => {
    renderHome()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'main')
    expect(main).not.toContainElement(screen.getByRole('contentinfo'))
  })

  it('shows "Demo data" in demo mode and never a database status', () => {
    renderHome()
    expect(screen.getByText('Demo data')).toBeInTheDocument()
    expect(screen.queryByText(/Supabase/)).toBeNull()
  })
})

describe('admin redirect note', () => {
  it('explains the redirect once, offers Sign in when signed out, and clears the router state', async () => {
    renderHome({ pathname: '/', state: { adminDenied: true, from: '/admin/players' } })
    const note = screen.getByText('That page is for admins.').closest('[role="status"]') as HTMLElement
    expect(note).toBeInTheDocument()
    await waitFor(() => expect(state).toBeNull())
    expect(screen.getByText('That page is for admins.')).toBeInTheDocument() // still shown after clearing
    await act(async () => {
      await userEvent.click(within(note).getByRole('button', { name: 'Sign in' }))
    })
    expect(screen.queryByText('That page is for admins.')).toBeNull()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('is absent on a normal visit', () => {
    renderHome()
    expect(screen.queryByText('That page is for admins.')).toBeNull()
  })
})
