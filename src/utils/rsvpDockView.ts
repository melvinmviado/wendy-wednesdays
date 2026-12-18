import type { RsvpStatus } from '../types/rsvp'
import { formatSessionDate, type RsvpPhase } from './rsvpSchedule'

export interface DockInput {
  phase: RsvpPhase | null
  loading: boolean
  failed: boolean
  sessionDate: string | null
  inCount: number
  capacity: number | null
  waitlistCount: number
  myStatus: RsvpStatus | null
  /** Waitlist place (1 = first in line), or null when confirmed or not in. */
  myWaitlistPosition: number | null
  /** "3h 15m" until RSVPs close, when that is soon enough to be worth showing. Null otherwise. */
  closesIn?: string | null
  /** "Wed, Nov 25, 9:00 AM EST": when RSVPs open, while they have not yet. Null otherwise. */
  opensAt?: string | null
}

/**
 * The dock's two lines. `title` (line 1) is the date and the count; `detail` (line 2) is either the
 * countdown (`urgent`: drawn bold and never truncated) or a quieter hint. `label` is the whole
 * thing as one sentence, for the button's accessible name.
 */
interface Lines {
  title: string
  detail: string
  urgent: boolean
  label: string
}

/** What the dock shows. The kind decides the action on the right. */
export type DockView =
  | { kind: 'loading' }
  | { kind: 'error' }
  | ({ kind: 'live' } & Lines)
  | ({ kind: 'upcoming' } & Lines)
  | ({ kind: 'locked'; mine: 'going' | 'waitlist' | null; waitlistPosition: number | null } & Lines)
  | ({ kind: 'open' } & Lines)
  | ({ kind: 'full'; joinNumber: number } & Lines)
  | ({ kind: 'going' } & Lines)
  | ({ kind: 'waitlisted'; waitlistPosition: number } & Lines)

const SEE = "See who's playing"

/** "6 spots left" / "1 spot left" / "Full": the one count wording, used by the dock and the sheet. */
export function spotsLeftText(inCount: number, capacity: number): string {
  const left = Math.max(0, capacity - inCount)
  return left === 0 ? 'Full' : `${left} spot${left === 1 ? '' : 's'} left`
}

export function getDockView(i: DockInput): DockView {
  if (i.phase === null || i.sessionDate === null || i.capacity === null) {
    return i.failed && !i.loading ? { kind: 'error' } : { kind: 'loading' }
  }
  const date = formatSessionDate(i.sessionDate)
  const cap = i.capacity
  const lines = (title: string, extra?: string): Lines => {
    const detail = i.closesIn ? `Closes in ${i.closesIn}` : SEE
    const label = [title, extra, i.closesIn ? `RSVPs close in ${i.closesIn}` : null, SEE].filter(Boolean).join('. ')
    return { title, detail, urgent: !!i.closesIn, label }
  }

  if (i.phase === 'live') {
    return { kind: 'live', title: 'Live now', detail: "See tonight's roster", urgent: false, label: "Live now. See tonight's roster" }
  }

  if (i.phase === 'upcoming') {
    const opens = `RSVPs open ${i.opensAt ?? 'soon'}`
    return { kind: 'upcoming', title: date, detail: opens, urgent: false, label: `${date}. ${opens}. ${SEE}` }
  }

  const waitlistPosition = i.myStatus === 'in' ? i.myWaitlistPosition : null
  const mine = i.myStatus !== 'in' ? null : waitlistPosition === null ? 'going' : 'waitlist'

  if (i.phase === 'locked') {
    const title = `${date} · RSVPs closed`
    const detail = `${i.inCount} going`
    return { kind: 'locked', title, detail, urgent: false, label: `${title}. ${detail}. ${SEE}`, mine, waitlistPosition }
  }
  const title = `${date} · ${spotsLeftText(i.inCount, cap)}`
  if (mine === 'going') return { kind: 'going', ...lines(title, "You're going") }
  if (mine === 'waitlist' && waitlistPosition !== null) {
    return { kind: 'waitlisted', ...lines(title, `You're number ${waitlistPosition} on the waitlist`), waitlistPosition }
  }
  return i.phase === 'full'
    ? { kind: 'full', ...lines(title, i.waitlistCount > 0 ? `${i.waitlistCount} on the waitlist` : undefined), joinNumber: i.waitlistCount + 1 }
    : { kind: 'open', ...lines(title) }
}

/**
 * What the dock's polite live region says. Only the visitor's own status and the phase: never the
 * headcount, so a 30 s poll that sees someone else RSVP stays silent. `open` says nothing (after a
 * cancel the Undo toast already speaks).
 */
export function describeForScreenReader(view: DockView): string {
  switch (view.kind) {
    case 'loading':
    case 'error':
    case 'open':
      return ''
    case 'live':
      return 'Live run in progress.'
    case 'upcoming':
      return `${view.detail}.`
    case 'locked':
      return `RSVPs are closed.${view.mine === 'going' ? " You're going." : ''}${
        view.mine === 'waitlist' ? ` You're number ${view.waitlistPosition} on the waitlist.` : ''
      }`
    case 'going':
      return "You're going."
    case 'waitlisted':
      return `You're number ${view.waitlistPosition} on the waitlist.`
    case 'full':
      return 'The run is full.'
  }
}
