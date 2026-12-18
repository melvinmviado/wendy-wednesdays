import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { DemoAuthProvider } from '@/context/DemoAuthProvider'
import { CourtBoardPage, CurrentCourtsRedirect, EventCourtsRedirect } from './CourtBoardPage'
import { NotFoundPage } from './NotFoundPage'

function Where() {
  const { pathname, search, state } = useLocation()
  return <p data-testid="where" data-follow={String(!!(state as { follow?: boolean } | null)?.follow)}>{`${pathname}${search}`}</p>
}

const at = (path: string) =>
  render(
    <DemoAuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/courts" element={<CurrentCourtsRedirect />} />
          <Route path="/events/:id" element={<EventCourtsRedirect />} />
          <Route path="/events/:id/courts" element={<Where />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>
    </DemoAuthProvider>,
  )

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-17T15:00:00Z')) // Thu Dec 17, Toronto: the next run is Dec 23
  localStorage.clear()
})
afterEach(() => vi.useRealTimers())

describe('/courts', () => {
  it("redirects to the current run's board and keeps ?tv=1", () => {
    at('/courts?tv=1')
    expect(screen.getByTestId('where')).toHaveTextContent('/events/2026-12-23/courts?tv=1')
    expect(screen.getByTestId('where')).toHaveAttribute('data-follow', 'true')
  })

  it('on a Wednesday before the run ends, it is that night', () => {
    vi.setSystemTime(new Date('2026-12-23T23:00:00Z')) // Wed Dec 23, 6 PM Toronto
    at('/courts')
    expect(screen.getByTestId('where')).toHaveTextContent('/events/2026-12-23/courts')
  })

  it('/events/:id goes to that run\'s courts', () => {
    at('/events/2026-12-16')
    expect(screen.getByTestId('where')).toHaveTextContent('/events/2026-12-16/courts')
  })
})

describe('NotFoundPage', () => {
  it('names the problem and offers the leaderboard, this week\'s courts and the rules', () => {
    at('/event/2026-12-23/courts')
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    const links = within(screen.getByRole('navigation', { name: 'Where to go' }))
    expect(links.getByRole('link', { name: 'Leaderboard' })).toHaveAttribute('href', '/')
    expect(links.getByRole('link', { name: "This week's courts" })).toHaveAttribute('href', '/courts')
    expect(links.getByRole('link', { name: 'Rules & FAQ' })).toHaveAttribute('href', '/rules')
    expect(document.title).toBe('Page not found · Wendy Wednesdays')
  })
})

describe('CourtBoardPage with a date that is not a run', () => {
  it('has the nav, plain copy, and a way to this week\'s courts', () => {
    render(
      <DemoAuthProvider>
        <MemoryRouter initialEntries={['/events/2026-12-24/courts']}>
          <Routes>
            <Route path="/events/:id/courts" element={<CourtBoardPage />} />
          </Routes>
        </MemoryRouter>
      </DemoAuthProvider>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'No run on that date' })).toBeInTheDocument()
    expect(screen.getByText(/Wednesday runs only/)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "See this week's courts" })).toHaveAttribute('href', '/courts')
  })
})
