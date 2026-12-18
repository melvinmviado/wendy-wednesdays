import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { CheckEmail, RESEND_SECONDS } from './CheckEmail'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('CheckEmail', () => {
  it('focuses its heading, and "Resend link" waits 60 s, sends, then waits again', async () => {
    const onResend = vi.fn().mockResolvedValue(true)
    render(<CheckEmail email="me@example.com" kind="magic" onBack={() => {}} onResend={onResend} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(screen.getByRole('heading', { name: 'Check your email' })).toHaveFocus()

    const button = () => screen.getByRole('button', { name: /Resend link/ })
    expect(button()).toBeDisabled()
    expect(button()).toHaveTextContent(`Resend link in ${RESEND_SECONDS}s`)
    for (let i = 0; i < 59; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(button()).toHaveTextContent('Resend link in 1s')
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(button()).toBeEnabled()
    expect(button()).toHaveTextContent(/^Resend link$/)

    await act(async () => { fireEvent.click(button()) })
    expect(onResend).toHaveBeenCalledTimes(1)
    expect(button()).toHaveTextContent(`Resend link in ${RESEND_SECONDS}s`)
    expect(screen.getByRole('status')).toHaveTextContent('We sent a new sign-in link to me@example.com')
    // the ticking countdown is outside the live region
    expect(screen.getByRole('status')).not.toHaveTextContent(/Resend/)
  })

  it('a failed resend keeps the button available', async () => {
    const onResend = vi.fn().mockResolvedValue(false)
    render(<CheckEmail email="me@example.com" kind="magic" onBack={() => {}} onResend={onResend} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(RESEND_SECONDS * 1000) })
    for (let i = 0; i < RESEND_SECONDS; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Resend link/ })) })
    expect(screen.getByRole('button', { name: /Resend link/ })).toBeEnabled()
  })

  it('has no resend for a sign-up confirmation (that needs auth.resend)', () => {
    render(<CheckEmail email="me@example.com" kind="confirm" onBack={() => {}} />)
    expect(screen.queryByRole('button', { name: /Resend/ })).not.toBeInTheDocument()
  })
})
