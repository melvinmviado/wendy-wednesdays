import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Toasts } from '../admin/Toasts'
import { createDemoRsvpApi, type DemoRsvpOptions } from '../../data/rsvpDemo'
import { resetDeviceMemory } from '../../data/rsvpDevice'
import { useToasts } from '../../hooks/useToasts'
import { DemoAuthProvider } from '../../context/DemoAuthProvider'
import type { PlayerScore } from '../../types/leaderboard'
import { RsvpError, type RsvpApi } from '../../types/rsvp'
import { RsvpDock, UNDO_MS } from './RsvpDock'

const players: PlayerScore[] = Array.from({ length: 30 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, weeksPlayed: 0, totalPoints: 0 }))

let currentApi: RsvpApi
function Harness({ at, demo }: { at: string; demo?: DemoRsvpOptions }) {
  const toast = useToasts()
  const [api] = useState(() => createDemoRsvpApi({ now: () => new Date(at), players: () => players, ...demo }))
  currentApi = api
  return (
    <DemoAuthProvider>
      <RsvpDock players={players} toast={toast} api={api} />
      <Toasts toasts={toast.toasts} onDismiss={toast.dismiss} />
    </DemoAuthProvider>
  )
}

// user-event waits on timers, which are faked here; a plain click is all these tests need
const click = (el: Element) => act(async () => { fireEvent.click(el) })
const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const renderDock = async (at: string, demo?: DemoRsvpOptions) => {
  const utils = render(<Harness at={at} demo={demo} />)
  await settle()
  return utils
}
const dock = () => screen.getByRole('region', { name: 'Weekly RSVP' })
const joinAs = async (name: string) => {
  await click(within(dock()).getByRole('button', { name: /I'm in|Join waitlist/ }))
  await click(within(screen.getByRole('dialog')).getByRole('button', { name }))
  await click(within(screen.getByRole('dialog')).getByRole('button', { name: /Confirm RSVP|Join waitlist/ }))
  await settle()
}
const goingThenCancel = async () => {
  await joinAs('Player 20')
  await click(within(dock()).getByRole('button', { name: 'Cancel my spot' }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(new Date('2026-11-24T15:00:00Z'))
  localStorage.clear()
  resetDeviceMemory()
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
})
afterEach(() => vi.useRealTimers())

describe('RsvpDock', () => {
  it("open: two lines (date and spots left, then the way into the list) and an I'm in button, 44px+", async () => {
    vi.setSystemTime(new Date('2026-11-23T15:00:00Z')) // more than a day before the cutoff: no countdown
    await renderDock('2026-11-23T15:00:00Z')
    const summary = within(dock()).getByRole('button', { name: /Wed, Nov 25 · 13 spots left/ })
    expect(summary).toHaveTextContent('Wed, Nov 25 · 13 spots left')
    expect(summary).toHaveTextContent("See who's playing")
    expect(summary).not.toHaveTextContent('Next Run')
    const join = within(dock()).getByRole('button', { name: /I'm in/ })
    expect(join).toHaveClass('min-h-11')
    expect(join.className).toContain('disabled:opacity-50')
  })

  it('on the last day "Closes in" has line 2 to itself and never truncates', async () => {
    await renderDock('2026-11-24T21:45:00Z') // cutoff Tue 8 PM EST = 01:00Z
    const closes = within(dock()).getByText('Closes in 3h 15m')
    expect(closes).toHaveClass('whitespace-nowrap')
    expect(closes).not.toHaveClass('truncate')
    expect(within(dock()).getByText('Wed, Nov 25 · 13 spots left')).toHaveClass('truncate')
  })

  it('asks who you are the first time, then shows Going and says so', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await click(within(dock()).getByRole('button', { name: /I'm in/ }))
    expect(screen.getByRole('dialog', { name: "Who's Playing" })).toBeInTheDocument()
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Player 20' }))
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm RSVP' }))
    await settle()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(dock()).getByText('Going')).toBeInTheDocument()
    expect(within(dock()).getByRole('button', { name: /Wed, Nov 25 · 12 spots left. You're going/ })).toBeInTheDocument()
    expect(screen.getByText("You're in for Wed, Nov 25.")).toBeInTheDocument()
    expect(localStorage.getItem('wendy_rsvp_identity')).toContain('p20') // the next visit RSVPs in one tap
  })

  it('cancel shows an Undo toast; Undo keeps the spot and nothing is sent', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await goingThenCancel()
    expect(within(dock()).queryByText('Going')).not.toBeInTheDocument()
    expect(screen.getByText("You're out for Wed, Nov 25.")).toBeInTheDocument()

    const toast = screen.getByText("You're out for Wed, Nov 25.").closest('div')!.parentElement!
    await click(within(toast).getByRole('button', { name: 'Undo' }))
    expect(within(dock()).getByText('Going')).toBeInTheDocument()
    await settle(UNDO_MS + 1000)
    expect(within(dock()).getByText('Going')).toBeInTheDocument()
  })

  it('during the undo window the primary button reads "Undo", then goes back to I\'m in', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await goingThenCancel()
    expect(within(dock()).getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    await settle()
    expect(within(dock()).getByRole('button', { name: 'Undo' })).toHaveFocus() // focus stays in the dock
    await settle(UNDO_MS - 2)
    expect(within(dock()).getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    await settle(2)
    expect(within(dock()).queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
    expect(within(dock()).getByRole('button', { name: /I'm in/ })).toBeInTheDocument()
  })

  it("the dock's Undo puts the spot back and dismisses the cancel toast", async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await goingThenCancel()
    await click(within(dock()).getByRole('button', { name: 'Undo' }))
    expect(within(dock()).getByText('Going')).toBeInTheDocument()
    expect(screen.queryByText("You're out for Wed, Nov 25.")).not.toBeInTheDocument()
  })

  it('the toast says "Too late" when the cancel was already sent (page hidden mid-window)', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await goingThenCancel()
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    await settle()
    const toast = screen.getByText("You're out for Wed, Nov 25.").closest('div')!.parentElement!
    await click(within(toast).getByRole('button', { name: 'Undo' }))
    expect(screen.getByText('Too late to undo: that was already sent.')).toBeInTheDocument()
  })

  it('the dock\'s Undo after an early send says too late and never opens the join confirm (RV-P-04)', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await goingThenCancel()
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange')) // the cancel is sent now; its reply is still pending
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    await click(within(dock()).getByRole('button', { name: 'Undo' }))
    expect(screen.queryByRole('group', { name: /Add .* to the run\?/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Too late to undo: that was already sent.').length).toBeGreaterThan(0)
    await settle()
    expect(within(dock()).queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('full: the confirm step is about the waitlist, then shows the place with Cancel', async () => {
    await renderDock('2026-11-24T15:00:00Z', { capacity: 11 })
    expect(within(dock()).getByRole('button', { name: /Wed, Nov 25 · Full/ })).toBeInTheDocument()
    await click(within(dock()).getByRole('button', { name: 'Join waitlist (#1)' }))
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Player 20' }))
    const ask = screen.getByRole('group', { name: 'Join the waitlist?' })
    expect(ask).toHaveTextContent('The run is full (11/11). Add Player 20 as #1 on the waitlist?')
    expect(ask).toHaveTextContent('If someone cancels, you move up automatically.')
    expect(within(ask).queryByRole('button', { name: 'Confirm RSVP' })).not.toBeInTheDocument()
    await click(within(ask).getByRole('button', { name: 'Join waitlist' }))
    await settle()
    expect(within(dock()).getByText('Waitlist #1')).toBeInTheDocument()
    expect(within(dock()).getByRole('button', { name: 'Leave the waitlist' })).toBeInTheDocument()
    expect(screen.getByText(/You're #1 on the waitlist. You move up automatically/)).toBeInTheDocument()
  })

  it('locked: hides the toggle and shows the headcount', async () => {
    await renderDock('2026-11-25T23:30:00Z')
    expect(within(dock()).getByRole('button', { name: /RSVPs closed. 11 going/ })).toBeInTheDocument()
    expect(within(dock()).queryByRole('button', { name: /I'm in|Join waitlist|Cancel/ })).not.toBeInTheDocument()
  })

  it("live: swaps to the banner, which opens tonight's roster", async () => {
    await renderDock('2026-11-26T01:30:00Z')
    await click(within(dock()).getByRole('button', { name: /Live now/ }))
    expect(screen.getByRole('dialog', { name: "Tonight's Roster" })).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).queryByLabelText('Who are you?')).not.toBeInTheDocument()
  })

  it("the summary opens Who's Playing with the list in order and a 44px Close", async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await click(within(dock()).getByRole('button', { name: /13 spots left/ }))
    const sheet = screen.getByRole('dialog', { name: "Who's Playing" })
    expect(within(sheet).getByText(/Wed, Nov 25 • 11 of 24 going/)).toBeInTheDocument()
    expect(within(sheet).getByText('13 spots left')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Close' })).toHaveClass('h-11', 'w-11')
    const playing = within(within(sheet).getByRole('region', { name: 'Going' }))
    expect(playing.getAllByRole('listitem')).toHaveLength(11)
    expect(playing.getByText('Player 1')).toBeInTheDocument()
    expect(within(sheet).getAllByText('Guest')).toHaveLength(2)
  })

  it('your own row has a Cancel that closes the sheet and starts the undo window', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    await joinAs('Player 20')
    await click(within(dock()).getByRole('button', { name: /12 spots left/ }))
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText("You're out for Wed, Nov 25.")).toBeInTheDocument()
    expect(within(dock()).getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('the live region stays quiet on load and on polls, and speaks for your own changes', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    const live = within(dock()).getByRole('status')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveTextContent('')

    // someone else RSVPs; the next 30 s poll sees it
    await act(async () => { await currentApi.setRsvp({ identity: { kind: 'guest', name: 'Someone Else' }, status: 'in', token: 'other-device' }) })
    await settle(30_000)
    expect(within(dock()).getByText('Wed, Nov 25 · 12 spots left')).toBeInTheDocument()
    expect(live).toHaveTextContent('')

    await joinAs('Player 20')
    expect(live).toHaveTextContent("You're going.")
    await settle(30_000)
    expect(live).toHaveTextContent("You're going.")
  })

  it('"Try again" shows it is working, then says when it still failed', async () => {
    let fail = true
    function Flaky() {
      const toast = useToasts()
      const [api] = useState<RsvpApi>(() => {
        const base = createDemoRsvpApi({ now: () => new Date('2026-11-24T15:00:00Z'), players: () => players })
        return { ...base, getState: (t) => (fail ? Promise.reject(new RsvpError('NETWORK')) : base.getState(t)) }
      })
      return (
        <DemoAuthProvider>
          <RsvpDock players={players} toast={toast} api={api} />
        </DemoAuthProvider>
      )
    }
    render(<Flaky />)
    await settle()
    expect(within(dock()).getByRole('alert')).toHaveTextContent("Couldn't load this week's RSVPs.")
    await click(within(dock()).getByRole('button', { name: /Try again/ }))
    await settle()
    expect(within(dock()).getByRole('alert')).toHaveTextContent("Still can't reach the server.")
    fail = false
    await click(within(dock()).getByRole('button', { name: /Try again/ }))
    await settle()
    expect(within(dock()).getByRole('button', { name: /I'm in/ })).toBeInTheDocument()
  })

  it('steps out of the way (inert, off-screen) while a text field has focus', async () => {
    await renderDock('2026-11-24T15:00:00Z')
    const input = document.createElement('input')
    document.body.appendChild(input)
    act(() => input.focus())
    expect(dock()).toHaveClass('translate-y-full')
    expect(dock()).toHaveAttribute('inert')
    act(() => input.blur())
    await settle()
    expect(dock()).not.toHaveClass('translate-y-full')
    input.remove()
  })

  it('reserves room so nothing hides behind it, and clears the home indicator', async () => {
    const { container } = await renderDock('2026-11-24T15:00:00Z')
    expect(container.querySelector('[aria-hidden="true"].h-\\[calc\\(var\\(--spacing-dock\\)\\+env\\(safe-area-inset-bottom\\)\\)\\]')).not.toBeNull()
    expect(dock().className).toContain('pb-[env(safe-area-inset-bottom)]')
    expect(dock().className).toContain('z-40')
  })

  it('renders nothing (and does not crash) when RSVPs turn out to be unavailable after mounting', async () => {
    // The first render has no error yet; the first fetch then reports the migration is missing.
    // Hooks after an early return would throw "Rendered fewer hooks than expected" here.
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    function Unavailable() {
      const toast = useToasts()
      const [api] = useState(() => {
        const base = createDemoRsvpApi({ now: () => new Date('2026-11-24T15:00:00Z'), players: () => players })
        return { ...base, getState: () => Promise.reject(new RsvpError('UNAVAILABLE')) }
      })
      return (
        <DemoAuthProvider>
          <RsvpDock players={players} toast={toast} api={api} />
        </DemoAuthProvider>
      )
    }
    render(<Unavailable />)
    expect(dock()).toBeInTheDocument()
    await settle()
    expect(screen.queryByRole('region', { name: 'Weekly RSVP' })).not.toBeInTheDocument()
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})

describe('PairNightDockBar', () => {
  it('slides away with the keyboard like the dock, and explains itself on a phone when there is no button', async () => {
    const { PairNightDockBar } = await import('./PairNightDockBar')
    render(<PairNightDockBar sessionDate="2026-12-23" />)
    const bar = screen.getByRole('region', { name: 'Fixed Pairing Night' })
    const note = within(bar).getByText('No individual RSVPs this week.')
    expect(note).not.toHaveClass('hidden')
    const input = document.createElement('input')
    document.body.appendChild(input)
    act(() => input.focus())
    expect(bar).toHaveClass('translate-y-full')
    expect(bar).toHaveAttribute('inert')
    input.remove()
  })
})
