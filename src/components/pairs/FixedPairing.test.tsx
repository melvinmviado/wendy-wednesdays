import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { DemoAuthProvider } from '@/context/DemoAuthProvider'
import { createDemoPairApi, demoPairNight } from '@/data/pairNightsDemo'
import { HolidayBreakBanner } from '@/components/leaderboard/HolidayBreakBanner'
import { useHomeTabs } from '@/hooks/useHomeTabs'
import { usePairNights } from '@/hooks/usePairNights'
import { createDemoRsvpApi } from '@/data/rsvpDemo'
import { resetDeviceMemory } from '@/data/rsvpDevice'
import { LeaderboardView } from '@/components/leaderboard/LeaderboardView'
import { RsvpDock } from '@/components/rsvp/RsvpDock'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairNight } from '@/types/pairs'
import type { HolidayBreak } from '@/utils/pairNights'
import { Toasts } from '@/components/admin/Toasts'
import { useToasts, type ToastApi } from '@/hooks/useToasts'
import { FixedPairingView, UNDO_MS } from './FixedPairingView'

const players: PlayerScore[] = Array.from({ length: 8 }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}`, weeksPlayed: 0, totalPoints: 0 }))
const nightsFor = (): PairNight[] => [demoPairNight('2026-12-23', 3), demoPairNight('2026-12-30', 3)].map((n) => ({ ...n, teamCount: 0 }))

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })
const click = (el: Element) => act(async () => { fireEvent.click(el) })
const choose = (el: Element, value: string) => act(async () => { fireEvent.change(el, { target: { value } }) })

type Seed = (api: ReturnType<typeof createDemoPairApi>) => void

function Harness({ seed, toast, onApi }: { seed?: Seed; toast?: ToastApi; onApi?: Seed }) {
  const [api] = useState(() => {
    const a = createDemoPairApi({ players: () => players, nights: nightsFor(), persist: false })
    seed?.(a)
    onApi?.(a)
    return a
  })
  return (
    <DemoAuthProvider>
      <FixedPairingView nights={nightsFor()} now={new Date()} players={players} onSignIn={() => {}} onOpenLeaderboard={() => {}} toast={toast} api={api} selfRegistration />
    </DemoAuthProvider>
  )
}

/** The App's toasts, drawn, so the Undo button can be pressed. */
function WithToasts({ seed, onApi }: { seed?: Seed; onApi?: Seed }) {
  const toasts = useToasts()
  return (
    <>
      <Harness seed={seed} toast={toasts} onApi={onApi} />
      <Toasts toasts={toasts.toasts} onDismiss={toasts.dismiss} />
    </>
  )
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(new Date('2026-12-17T15:00:00Z'))
  localStorage.clear()
  resetDeviceMemory()
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
})
afterEach(() => vi.useRealTimers())

describe('FixedPairingView', () => {
  it('by default explains the group-chat sign-up instead of a form, and still lists the teams', async () => {
    const api = createDemoPairApi({ players: () => players, nights: nightsFor(), persist: false })
    await api.adminRegister({ sessionDate: '2026-12-23', player1Id: 'p1', player2Id: 'p2' })
    render(
      <DemoAuthProvider>
        <FixedPairingView nights={nightsFor()} now={new Date()} players={players} onSignIn={() => {}} onOpenLeaderboard={() => {}} api={api} />
      </DemoAuthProvider>,
    )
    await flush()
    expect(screen.getByRole('region', { name: 'How to register a team' })).toHaveTextContent('group chat')
    expect(screen.queryByRole('form', { name: 'Register a team' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sign in/i })).not.toBeInTheDocument()
    expect(screen.getByText('Player 1 & Player 2')).toBeInTheDocument()
  })

  it('registers a team, shows it as yours, and withdraws it', async () => {
    render(<Harness />)
    await flush()
    expect(screen.getByText('0 / 3')).toBeInTheDocument()
    expect(screen.getByText('No teams yet. Teams are added by the organizers from the group chat.')).toBeInTheDocument()
    expect(screen.getByText('3 team spots left')).toBeInTheDocument()

    const form = screen.getByRole('form', { name: 'Register a team' })
    const register = within(form).getByRole('button', { name: 'Register team' })
    expect(register).toBeDisabled()
    await choose(within(form).getByLabelText('Player 1 (you)'), 'p1')
    await choose(within(form).getByLabelText('Player 2 (your partner)'), 'p2')
    await click(register)
    await flush()

    const card = screen.getByRole('region', { name: 'Your team' })
    expect(within(card).getByText('Player 1 & Player 2')).toBeInTheDocument()
    expect(within(card).getByText('2 spots confirmed')).toBeInTheDocument()
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Registered teams' })).getByText('You')).toBeInTheDocument()

    await click(within(card).getByRole('button', { name: 'Withdraw team' }))
    await click(within(screen.getByRole('dialog', { name: 'Withdraw your team?' })).getByRole('button', { name: 'Withdraw team' }))
    await flush()
    expect(screen.queryByRole('region', { name: 'Your team' })).not.toBeInTheDocument()
    expect(screen.getByText('0 / 3')).toBeInTheDocument()
  })

  it('withdraw waits behind an Undo toast: Undo keeps the team, otherwise it goes after the window', async () => {
    let api!: ReturnType<typeof createDemoPairApi>
    const seed: Seed = (a) => void a.register({ sessionDate: '2026-12-23', partnerId: 'p2', asPlayerId: 'p1' })
    render(<WithToasts seed={seed} onApi={(a) => (api = a)} />)
    await flush()
    await choose(within(screen.getByRole('form', { name: 'Register a team' })).getByLabelText('Player 1 (you)'), 'p1')
    await flush()

    const withdrawOnce = async () => {
      await click(within(screen.getByRole('region', { name: 'Your team' })).getByRole('button', { name: 'Withdraw team' }))
      await click(within(screen.getByRole('dialog', { name: 'Withdraw your team?' })).getByRole('button', { name: 'Withdraw team' }))
    }
    await withdrawOnce()
    expect(screen.queryByRole('region', { name: 'Your team' })).not.toBeInTheDocument()
    expect(screen.getByText('Team withdrawn.')).toBeInTheDocument()
    await click(screen.getByRole('button', { name: 'Undo' }))
    await flush()
    expect(screen.getByRole('region', { name: 'Your team' })).toBeInTheDocument()
    expect((await api.getRoster('2026-12-23')).teamCount).toBe(1)

    await withdrawOnce()
    await act(async () => { await vi.advanceTimersByTimeAsync(UNDO_MS) })
    await flush()
    expect((await api.getRoster('2026-12-23')).teamCount).toBe(0)
    expect(screen.queryByRole('region', { name: 'Your team' })).not.toBeInTheDocument()
  })

  it('disables players already on a team and leaves you out of the partner list', async () => {
    render(<Harness seed={(api) => void api.register({ sessionDate: '2026-12-23', partnerId: 'p4', asPlayerId: 'p3' })} />)
    await flush()
    const form = screen.getByRole('form', { name: 'Register a team' })
    await choose(within(form).getByLabelText('Player 1 (you)'), 'p1')
    const partner = within(form).getByLabelText('Player 2 (your partner)')
    expect(within(partner).getByRole('option', { name: 'Player 3 (on a team)' })).toBeDisabled()
    expect(within(partner).getByRole('option', { name: 'Player 2' })).toBeEnabled()
    expect(within(partner).queryByRole('option', { name: 'Player 1' })).not.toBeInTheDocument()
  })

  it('the date toggle switches the roster', async () => {
    render(<Harness seed={(api) => void api.register({ sessionDate: '2026-12-30', partnerId: 'p6', asPlayerId: 'p5' })} />)
    await flush()
    const toggle = screen.getByRole('tablist', { name: 'Select night' })
    expect(within(toggle).getByRole('tab', { name: 'Wed, Dec 23' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('Player 5 & Player 6')).not.toBeInTheDocument()
    await click(within(toggle).getByRole('tab', { name: 'Wed, Dec 30' }))
    await flush()
    expect(screen.getByText('Player 5 & Player 6')).toBeInTheDocument()
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('names the selected night in the steps, and shows them while the teams load', async () => {
    const api = createDemoPairApi({ players: () => players, nights: nightsFor(), persist: false })
    let release!: () => void
    const slow = { ...api, getRoster: (d: string, me?: string | null) => new Promise<Awaited<ReturnType<typeof api.getRoster>>>((ok) => { release = () => void api.getRoster(d, me).then(ok) }) }
    render(
      <DemoAuthProvider>
        <FixedPairingView nights={nightsFor()} now={new Date()} players={players} onSignIn={() => {}} onOpenLeaderboard={() => {}} api={slow} />
      </DemoAuthProvider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Loading teams…')
    expect(screen.getByRole('region', { name: 'How to register a team' })).toHaveTextContent('votes in the poll for Wed, Dec 23 in the group chat')
    await act(async () => { release(); await vi.advanceTimersByTimeAsync(0) })
    expect(screen.queryByText('Loading teams…')).not.toBeInTheDocument()
  })

  it('the night pills are tabs: arrow keys, Home and End move between nights', async () => {
    render(<Harness />)
    await flush()
    const first = screen.getByRole('tab', { name: 'Wed, Dec 23' })
    const second = screen.getByRole('tab', { name: 'Wed, Dec 30' })
    expect(first).toHaveAttribute('tabindex', '0')
    expect(second).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', first.id)
    first.focus()
    await act(async () => { fireEvent.keyDown(first, { key: 'ArrowRight' }) })
    await flush()
    expect(second).toHaveAttribute('aria-selected', 'true')
    expect(second).toHaveFocus()
    await act(async () => { fireEvent.keyDown(second, { key: 'Home' }) })
    expect(first).toHaveAttribute('aria-selected', 'true')
    await act(async () => { fireEvent.keyDown(first, { key: 'End' }) })
    expect(second).toHaveAttribute('aria-selected', 'true')
  })

  it('shows times in Toronto, and closes registration on Tuesday 8 PM', async () => {
    vi.setSystemTime(new Date('2026-12-23T01:00:00Z'))
    render(<Harness />)
    await flush()
    expect(screen.getByText(/Wed, Dec 23, 8:00\s?PM – 10:00\s?PM EST/)).toBeInTheDocument()
    expect(screen.getByText(/Registration closed\./)).toBeInTheDocument()
    expect(screen.getByText('Registration is closed.')).toBeInTheDocument()
  })
})

describe('tabs and banner over time', () => {
  // What App.tsx wires together: the nights decide the tabs and the banner.
  function HomeTabsOnly() {
    const [api] = useState(() => createDemoPairApi({ players: () => players, persist: false }))
    const pairs = usePairNights(api)
    const { tabs, view, select } = useHomeTabs(pairs)
    return (
      <>
        <div role="tablist">
          {tabs.map(({ value: v, label }) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => select(v)}>
              {label}
            </button>
          ))}
        </div>
        {pairs.holidayBreak && <HolidayBreakBanner holidayBreak={pairs.holidayBreak} />}
      </>
    )
  }
  const Home = () => (
    <MemoryRouter>
      <HomeTabsOnly />
    </MemoryRouter>
  )

  it('shows the Fixed Pairing tab and the banner during the break, and drops them after Dec 30 10 PM Toronto', async () => {
    vi.setSystemTime(new Date('2026-12-31T02:58:00Z')) // Wed Dec 30, 9:58 PM Toronto
    render(<Home />)
    await flush()
    expect(screen.getByRole('complementary', { name: 'Holiday break' })).toHaveTextContent(
      'Holiday break: Dec 23 & Dec 30 are Fixed Pairing Nights. No season points. Regular play resumes Jan 6.',
    )
    await click(screen.getByRole('tab', { name: 'Fixed Pairing' }))
    expect(screen.getByRole('tab', { name: 'Fixed Pairing' })).toHaveAttribute('aria-selected', 'true')

    await act(async () => { await vi.advanceTimersByTimeAsync(120_000) }) // two refreshes later: 10:00 PM has passed
    expect(screen.queryByRole('tab', { name: 'Fixed Pairing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: 'Holiday break' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Leaderboard' })).toHaveAttribute('aria-selected', 'true')
  })

  it('well before the break: the tab is there (registration open now) but no banner yet', async () => {
    vi.setSystemTime(new Date('2026-11-25T12:00:00Z'))
    render(<Home />)
    await flush()
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Leaderboard', 'Results', 'Fixed Pairing'])
    expect(screen.queryByRole('complementary', { name: 'Holiday break' })).not.toBeInTheDocument()
  })
})

describe('RsvpDock on a Fixed Pairing Night', () => {
  const Dock = ({ dates, onOpenPairs }: { dates: string[] | null; onOpenPairs?: () => void }) => {
    const [api] = useState(() => createDemoRsvpApi({ now: () => new Date(), players: () => players }))
    return (
      <DemoAuthProvider>
        <RsvpDock players={players} toast={{ push: () => 0, dismiss: () => {} }} api={api} pairNightDates={dates} onOpenPairs={onOpenPairs} />
      </DemoAuthProvider>
    )
  }

  it('points to team registration on a pair night, shows nothing while the nights load, and the RSVP bar otherwise', async () => {
    const open = vi.fn()
    const { rerender } = render(<Dock dates={['2026-12-23']} onOpenPairs={open} />)
    await flush()
    expect(screen.queryByRole('region', { name: 'Weekly RSVP' })).not.toBeInTheDocument()
    const bar = screen.getByRole('region', { name: 'Fixed Pairing Night' })
    expect(bar).toHaveTextContent('Wed, Dec 23 is a Fixed Pairing Night.')
    await click(within(bar).getByRole('button', { name: 'Register a team' }))
    const dialog = screen.getByRole('dialog', { name: 'How to register a team' })
    expect(dialog).toHaveTextContent('group chat')
    expect(open).not.toHaveBeenCalled()
    await click(within(dialog).getByRole('button', { name: 'See the teams' }))
    expect(open).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    rerender(<Dock dates={['2026-12-23']} />) // already on the tab: no button
    expect(within(screen.getByRole('region', { name: 'Fixed Pairing Night' })).queryByRole('button')).not.toBeInTheDocument()
    rerender(<Dock dates={null} />)
    expect(screen.queryByRole('region', { name: 'Weekly RSVP' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Fixed Pairing Night' })).not.toBeInTheDocument()
    rerender(<Dock dates={['2026-12-30']} />)
    expect(screen.getByRole('region', { name: 'Weekly RSVP' })).toBeInTheDocument()
  })
})

describe('LeaderboardView banner', () => {
  const view = (holidayBreak: HolidayBreak | null) => (
    <DemoAuthProvider>
      <LeaderboardView
        players={players}
        movement={new Map()}
        loading={false}
        loaded
        error={null}
        isAdmin={false}
        isConfigured={false}
        canClaim={false}
        onRefresh={() => {}}
        onResetDemo={() => false}
        onRecordWeek={() => {}}
        onOpenWeek={() => {}}
        onSignIn={() => {}}
        holidayBreak={holidayBreak}
        onOpenPairs={() => {}}
      />
    </DemoAuthProvider>
  )

  it('appears only during a break, standings unchanged', () => {
    const { rerender } = render(view({ dates: ['2026-12-23', '2026-12-30'], resumesOn: '2027-01-06', allFixedPairs: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Register a team' }))
    const dialog = screen.getByRole('dialog', { name: 'How to register a team' })
    expect(dialog).toHaveTextContent("Pick a partner. Then only one of you votes in that night's poll in the group chat.")
    expect(dialog).toHaveTextContent("You don't need an account or to claim your name here.")
    fireEvent.click(within(dialog).getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Player 1')).toBeInTheDocument()
    rerender(view(null))
    expect(screen.queryByRole('complementary', { name: 'Holiday break' })).not.toBeInTheDocument()
    expect(screen.getByText('Player 1')).toBeInTheDocument()
  })
})
