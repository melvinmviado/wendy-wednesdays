import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { Toasts } from './Toasts'
import { useToasts, type ToastApi } from '@/hooks/useToasts'

let api!: ToastApi
function Harness({ placement }: { placement?: 'dock' | 'bottom' | 'top' }) {
  const toasts = useToasts()
  useEffect(() => {
    api = toasts
  })
  return (
    <>
      <button>page</button>
      <Toasts toasts={toasts.toasts} onDismiss={toasts.dismiss} placement={placement} />
    </>
  )
}

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const toastOf = (text: string) => screen.getByText(text).parentElement as HTMLElement

describe('Toasts', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('a success toast goes after 3.5 s', () => {
    render(<Harness />)
    act(() => void api.push('success', 'Saved.'))
    advance(3400)
    expect(screen.getByText('Saved.')).toBeInTheDocument()
    advance(200)
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  })

  it('pauses while hovered and resumes on leave', () => {
    render(<Harness />)
    act(() => void api.push('success', 'Saved.'))
    advance(1000)
    fireEvent.mouseEnter(toastOf('Saved.'))
    advance(10_000)
    expect(screen.getByText('Saved.')).toBeInTheDocument()
    fireEvent.mouseLeave(toastOf('Saved.'))
    advance(2400)
    expect(screen.getByText('Saved.')).toBeInTheDocument()
    advance(200)
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  })

  it('pauses while focus is inside it and resumes on blur', () => {
    render(<Harness />)
    act(() => void api.push('success', 'Saved.'))
    const dismiss = screen.getByRole('button', { name: 'Dismiss notification' })
    act(() => dismiss.focus())
    advance(10_000)
    expect(screen.getByText('Saved.')).toBeInTheDocument()
    act(() => screen.getByRole('button', { name: 'page' }).focus())
    advance(3600)
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  })

  it('error toasts stay until dismissed, even with a duration', () => {
    render(<Harness />)
    act(() => void api.push('error', 'Could not save.', { durationMs: 1000 }))
    advance(60_000)
    expect(screen.getByText('Could not save.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(screen.queryByText('Could not save.')).not.toBeInTheDocument()
  })

  it('an Undo toast leaves when its window closes, even while hovered, so Undo never outlives the send', () => {
    render(<Harness />)
    const onClick = vi.fn()
    act(() => void api.push('success', "You're out.", { durationMs: 5000, action: { label: 'Undo', onClick } }))
    fireEvent.mouseEnter(toastOf("You're out."))
    advance(4900)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    advance(200)
    expect(screen.queryByText("You're out.")).not.toBeInTheDocument()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('an action that returns false says it was too late instead of vanishing', () => {
    render(<Harness />)
    act(() => void api.push('success', "You're out.", { durationMs: 5000, action: { label: 'Undo', onClick: () => false } }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByText(/Too late to undo/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
    advance(3600)
    expect(screen.queryByText(/Too late to undo/)).not.toBeInTheDocument()
  })

  it('pressing the action runs it, closes the toast and hands focus back', () => {
    render(<Harness />)
    const onClick = vi.fn()
    act(() => void api.push('success', 'Team withdrawn.', { durationMs: 5000, action: { label: 'Undo', onClick } }))
    const page = screen.getByRole('button', { name: 'page' })
    act(() => page.focus())
    const undo = screen.getByRole('button', { name: 'Undo' })
    act(() => undo.focus())
    fireEvent.click(undo)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Team withdrawn.')).not.toBeInTheDocument()
    expect(page).toHaveFocus()
  })

  it('has one polite and one assertive region, with no roles nested inside them', () => {
    const { container } = render(<Harness />)
    act(() => {
      api.push('success', 'Saved.')
      api.push('error', 'Failed.')
    })
    const polite = container.querySelector('[aria-live="polite"]')
    const assertive = container.querySelector('[aria-live="assertive"]')
    expect(polite).toHaveTextContent('Saved.')
    expect(assertive).toHaveTextContent('Failed.')
    expect(container.querySelectorAll('[aria-live] [role="status"], [aria-live] [role="alert"], [aria-live] [aria-live]')).toHaveLength(0)
  })

  it('placement="bottom" drops the RSVP dock offset; the 44 px dismiss stays', () => {
    const { container, rerender } = render(<Harness />)
    expect((container.lastElementChild as HTMLElement).className).toContain('--spacing-dock')
    rerender(<Harness placement="bottom" />)
    expect((container.lastElementChild as HTMLElement).className).not.toContain('--spacing-dock')
    act(() => void api.push('success', 'Saved.'))
    expect(screen.getByRole('button', { name: 'Dismiss notification' }).className).toContain('h-11 w-11')
  })

  it('placement="top" sits under the admin header, clear of bottom save and selection bars', () => {
    const { container } = render(<Harness placement="top" />)
    const host = container.lastElementChild as HTMLElement
    expect(host.className).toContain('--spacing-admin-header')
    expect(host.className).not.toContain('bottom-')
  })

  it('an error toast with an action stays until dismissed unless the caller sets an expiry', () => {
    render(<Harness />)
    act(() => void api.push('error', 'Could not save.', { action: { label: 'Retry', onClick: () => undefined } }))
    advance(60_000)
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    act(() => void api.push('error', 'Too slow.', { action: { label: 'Undo', onClick: () => undefined, expiresAt: Date.now() + 5000 } }))
    advance(5100)
    expect(screen.queryByText('Too slow.')).not.toBeInTheDocument()
    expect(screen.getByText('Could not save.')).toBeInTheDocument()
  })

  it('an Undo with expiresAt: null has no deadline: hovering keeps it (RV-S-07)', () => {
    render(<Harness />)
    act(() => void api.push('success', 'Ada archived.', { durationMs: 8000, action: { label: 'Undo', onClick: () => undefined, expiresAt: null } }))
    fireEvent.mouseEnter(toastOf('Ada archived.'))
    advance(20_000)
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('keeps at most three error toasts, dropping the oldest (RV-S-08)', () => {
    render(<Harness />)
    for (const n of [1, 2, 3, 4, 5]) act(() => void api.push('error', `Failed ${n}.`))
    expect(screen.queryByText('Failed 2.')).not.toBeInTheDocument()
    expect(screen.getAllByText(/^Failed \d\.$/).map((e) => e.textContent)).toEqual(['Failed 3.', 'Failed 4.', 'Failed 5.'])
  })

  it('"too late" keeps keyboard focus in the toast, on Dismiss (RV-S-06)', () => {
    render(<Harness />)
    act(() => void api.push('success', "You're out.", { durationMs: 5000, action: { label: 'Undo', onClick: () => false } }))
    const undo = screen.getByRole('button', { name: 'Undo' })
    act(() => undo.focus())
    fireEvent.click(undo)
    expect(screen.getByRole('button', { name: 'Dismiss notification' })).toHaveFocus()
  })
})
