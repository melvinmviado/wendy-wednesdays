import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { EventSettings } from '../../lib/eventSettings'
import { getDockView } from '../../utils/rsvpDockView'
import { RsvpScheduleInfo } from './RsvpScheduleInfo'

// Run Wed Nov 25 2026, Toronto (EST): cutoff Tue 8 PM = Nov 25 01:00Z, run 8-10 PM = Nov 26 01:00Z-03:00Z.
const at = (iso: string) => new Date(iso)

describe('RsvpScheduleInfo', () => {
  it('shows the run, the cutoff with its zone label, and a countdown', () => {
    render(<RsvpScheduleInfo sessionDate="2026-11-25" now={at('2026-11-24T22:45:00Z')} settings={null} />)
    expect(screen.getByText('Wed, Nov 25, 8:00 PM – 10:00 PM EST')).toBeInTheDocument()
    expect(screen.getByText('RSVPs close Tue, Nov 24, 8:00 PM EST')).toBeInTheDocument()
    expect(screen.getByText('(in 2h 15m)')).toBeInTheDocument()
  })

  it('shows "RSVPs closed" from exactly the cutoff', () => {
    render(<RsvpScheduleInfo sessionDate="2026-11-25" now={at('2026-11-25T01:00:00Z')} settings={null} />)
    expect(screen.getByRole('status')).toHaveTextContent('RSVPs closed')
    expect(screen.queryByText(/RSVPs close /)).not.toBeInTheDocument()
  })

  it('tells an admin the list is closed to players only', () => {
    render(<RsvpScheduleInfo sessionDate="2026-11-25" now={at('2026-11-25T01:00:00Z')} settings={null} admin />)
    expect(screen.getByRole('status')).toHaveTextContent('Closed to players. You can still change the list; the court board flags the changes.')
  })

  it('follows the admin settings, in the event zone whatever the viewer zone is', () => {
    const settings: EventSettings = {
      rsvpOpenAt: null,
      rsvpCutoffAt: '2026-11-25T20:00:00.000Z', // 3 PM EST, earlier than the default
      eventStartAt: '2026-11-26T00:30:00.000Z',
      eventEndAt: '2026-11-26T02:30:00.000Z',
      timezone: 'America/Toronto',
      capacity: 24,
      updatedAt: '2026-11-20T00:00:00.000Z',
      updatedBy: null,
    }
    render(<RsvpScheduleInfo sessionDate="2026-11-25" now={at('2026-11-25T19:00:00Z')} settings={settings} />)
    expect(screen.getByText('Wed, Nov 25, 7:30 PM – 9:30 PM EST')).toBeInTheDocument()
    expect(screen.getByText('RSVPs close Wed, Nov 25, 3:00 PM EST')).toBeInTheDocument()
    expect(screen.getByText('(in 1h)')).toBeInTheDocument()
  })

  it('renders nothing until the session is known', () => {
    const { container } = render(<RsvpScheduleInfo sessionDate={null} now={at('2026-11-25T19:00:00Z')} settings={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('dock line countdown', () => {
  const base = {
    phase: 'open' as const, loading: false, failed: false, sessionDate: '2026-11-25', inCount: 5, capacity: 24,
    waitlistCount: 0, myStatus: null, myWaitlistPosition: null,
  }
  it('adds the time left only when given, and never once locked', () => {
    expect(getDockView({ ...base, closesIn: '3h 15m' })).toMatchObject({ title: 'Wed, Nov 25 · 19 spots left', detail: 'Closes in 3h 15m' })
    expect(getDockView(base)).toMatchObject({ detail: "See who's playing", urgent: false })
    expect(getDockView({ ...base, phase: 'locked', closesIn: '1 min' })).toMatchObject({ title: 'Wed, Nov 25 · RSVPs closed', detail: '5 going' })
  })
})
