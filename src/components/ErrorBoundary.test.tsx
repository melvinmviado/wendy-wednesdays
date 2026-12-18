import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { claimTvReload, ErrorBoundary, isChunkLoadError } from './ErrorBoundary'

function Boom({ message = 'boom' }: { message?: string }): never {
  throw new Error(message)
}

let errors: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  sessionStorage.clear()
})
afterEach(() => errors.mockRestore())

describe('ErrorBoundary', () => {
  it('renders its children when nothing throws', () => {
    render(<ErrorBoundary><p>fine</p></ErrorBoundary>)
    expect(screen.getByText('fine')).toBeInTheDocument()
  })

  it('offers Reload and a way to the leaderboard instead of a blank page', () => {
    const reload = vi.fn()
    const original = window.location
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, reload, search: '' } })
    try {
      render(<ErrorBoundary><Boom /></ErrorBoundary>)
      expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Something went wrong')
      expect(screen.getByRole('link', { name: 'Go to the leaderboard' })).toHaveAttribute('href', '/')
      fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
      expect(reload).toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  it('says a new version is available when a page chunk fails to load', () => {
    render(<ErrorBoundary><Boom message="Failed to fetch dynamically imported module: /assets/RulesPage-abc.js" /></ErrorBoundary>)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A new version is available')
    expect(isChunkLoadError(new Error('boom'))).toBe(false)
  })

  it('lets a TV reload itself at most 3 times in 5 minutes', () => {
    const t = 1_000_000
    expect([claimTvReload(t), claimTvReload(t + 1), claimTvReload(t + 2), claimTvReload(t + 3)]).toEqual([true, true, true, false])
    expect(claimTvReload(t + 5 * 60_000 + 1)).toBe(true)
  })
})
