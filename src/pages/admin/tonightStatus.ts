import type { BoardState } from '../../lib/courtSettings'
import { formatEventDateTime } from '../../lib/datetime'
import type { PairNight } from '../../types/pairs'
import { SEASON_WEEKS } from '../../utils/playerStats'
import { formatSessionDate, SESSION_TIME_ZONE, type RsvpPhase } from '../../utils/rsvpSchedule'
import { ADMIN_ROUTES, type AdminRoutePath } from './adminRoutes'

// The dashboard's "At a glance" lines, as pure data built from the existing hooks' state.

export type StatusTone = 'action' | 'warn' | 'ok' | 'neutral'

export interface StatusLine {
  id: 'run' | 'pairs' | 'courts' | 'results'
  label: string
  state: 'ready' | 'loading' | 'error'
  text: string
  detail?: string
  tone: StatusTone
  /** The page that shows or fixes it. */
  to: AdminRoutePath
}

export interface TonightInput {
  now: Date
  rsvp: {
    loading: boolean
    unavailable: boolean
    error: string | null
    sessionDate: string | null
    phase: RsvpPhase | null
    inCount: number
    waitlistCount: number
    capacity: number | null
    cutoffAt: Date | null
  }
  pairNights: { loading: boolean; error: string | null; nights: PairNight[] }
  /** state null = not asked (no date yet, or a pair night). */
  board: { loading: boolean; error: string | null; state: BoardState | null }
  /** available false = no database (demo). */
  results: { available: boolean; loading: boolean; error: string | null; weeks: number[] }
}

/** "40 min", "5 h 10 min", "2 d 3 h". */
export function timeLeftLabel(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`
  const days = Math.floor(hours / 24)
  return hours % 24 ? `${days} d ${hours % 24} h` : `${days} d`
}

const PHASE_LABELS: Record<RsvpPhase, string> = {
  upcoming: 'RSVPs not open yet',
  open: 'RSVPs open',
  full: 'Full, waitlist open',
  locked: 'RSVPs closed',
  live: 'Playing now',
}

const when = (at: Date, timeZone: string) => formatEventDateTime(at.toISOString(), timeZone, { withZoneName: false })

/** "cutoff in 5 h (Tue, Dec 22, 8:00 PM)", or `passed` once it has gone by. */
function deadline(word: string, passed: string, at: Date, now: Date, timeZone: string): string {
  const left = at.getTime() - now.getTime()
  return left > 0 ? `${word} in ${timeLeftLabel(left)} (${when(at, timeZone)})` : passed
}

const registration = (n: PairNight, now: Date) => deadline('registration closes', 'registration closed', n.registrationCutoffAt, now, n.timezone)

const pairNightsAhead = (input: TonightInput) =>
  input.pairNights.nights
    .filter((n) => n.format === 'fixed_pairs' && input.now.getTime() < n.eventEndAt.getTime())
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))

/** The Fixed Pairing Night on the RSVP session's date, if it is one. */
export const sessionPairNight = (input: TonightInput): PairNight | undefined =>
  input.rsvp.sessionDate ? pairNightsAhead(input).find((n) => n.sessionDate === input.rsvp.sessionDate) : undefined

const teams = (n: PairNight) => `${n.teamCount}/${n.capacity} teams`

const loading = (id: StatusLine['id'], label: string, text: string, to: AdminRoutePath): StatusLine => ({ id, label, state: 'loading', text, tone: 'neutral', to })
const failed = (id: StatusLine['id'], label: string, text: string, detail: string | null, to: AdminRoutePath): StatusLine => ({
  id, label, state: 'error', text, detail: detail ?? undefined, tone: 'warn', to,
})

function runLine(input: TonightInput, pair: PairNight | undefined): StatusLine {
  const { rsvp, now } = input
  const base = { id: 'run' as const, label: 'Next run', to: ADMIN_ROUTES.event }
  if (rsvp.loading || input.pairNights.loading) return loading('run', base.label, 'Loading the next run…', base.to)
  if (rsvp.unavailable) return { ...base, state: 'ready', text: "RSVPs aren't set up on this database", tone: 'neutral' }
  if (rsvp.error || !rsvp.sessionDate) return failed('run', base.label, "Couldn't load the RSVP list", rsvp.error, base.to)
  const date = formatSessionDate(rsvp.sessionDate)
  if (pair) {
    return { ...base, state: 'ready', text: `${date} · Fixed Pairing Night`, detail: `${teams(pair)} · ${registration(pair, now)}`, tone: 'neutral' }
  }
  const counts = [rsvp.capacity !== null ? `${rsvp.inCount}/${rsvp.capacity} in` : `${rsvp.inCount} in`]
  if (rsvp.waitlistCount > 0) counts.push(`${rsvp.waitlistCount} on the waitlist`)
  if (rsvp.cutoffAt) counts.push(deadline('cutoff', 'cutoff passed', rsvp.cutoffAt, now, SESSION_TIME_ZONE))
  const phase = rsvp.phase ? PHASE_LABELS[rsvp.phase] : 'RSVPs'
  return { ...base, state: 'ready', text: `${date} · ${phase}`, detail: counts.join(' · '), tone: rsvp.phase === 'live' ? 'ok' : 'neutral' }
}

function courtsLine(input: TonightInput, pair: PairNight | undefined): StatusLine {
  const base = { id: 'courts' as const, label: 'Court board', to: ADMIN_ROUTES.courts }
  if (pair) return { ...base, state: 'ready', text: 'None on a Fixed Pairing Night', tone: 'neutral' }
  if (input.rsvp.loading || input.pairNights.loading || input.board.loading) return loading('courts', base.label, 'Checking the court board…', base.to)
  if (input.board.error) return failed('courts', base.label, "Couldn't check the court board", input.board.error, base.to)
  const cutoff = input.rsvp.cutoffAt
  const pastCutoff = cutoff !== null && input.now.getTime() >= cutoff.getTime()
  switch (input.board.state) {
    case 'published':
      return { ...base, state: 'ready', text: 'Published', tone: 'ok' }
    case 'draft':
      return { ...base, state: 'ready', text: 'Draft: not published yet', detail: 'Review it and publish.', tone: 'action' }
    case 'none':
      return pastCutoff
        ? { ...base, state: 'ready', text: 'Not generated yet', detail: 'The cutoff has passed: generate it or wait for the next automatic run (every 5 minutes).', tone: 'action' }
        : { ...base, state: 'ready', text: 'Not generated yet', detail: 'It is generated after the RSVP cutoff.', tone: 'neutral' }
    default:
      return { ...base, state: 'ready', text: 'No run date yet', tone: 'neutral' }
  }
}

function resultsLine({ results }: TonightInput): StatusLine {
  const base = { id: 'results' as const, label: 'Results', to: ADMIN_ROUTES.event }
  if (!results.available) return { ...base, state: 'ready', text: 'Recorded weeks need the database', tone: 'neutral' }
  if (results.loading) return loading('results', base.label, 'Checking recorded weeks…', base.to)
  if (results.error) return failed('results', base.label, "Couldn't check recorded weeks", results.error, base.to)
  const weeks = [...new Set(results.weeks)]
  if (weeks.length === 0) return { ...base, state: 'ready', text: 'No weeks recorded yet', tone: 'neutral' }
  return { ...base, state: 'ready', text: `Last recorded: Week ${Math.max(...weeks)}`, detail: `${weeks.length} of ${SEASON_WEEKS} weeks recorded`, tone: 'neutral' }
}

function pairsLine(input: TonightInput, pair: PairNight | undefined): StatusLine | null {
  const base = { id: 'pairs' as const, label: 'Fixed Pairing', to: ADMIN_ROUTES.event }
  if (input.pairNights.loading) return null
  if (input.pairNights.error) return failed('pairs', base.label, "Couldn't check Fixed Pairing Nights", input.pairNights.error, base.to)
  const next = pairNightsAhead(input).find((n) => n.sessionDate !== pair?.sessionDate)
  if (!next) return null
  return { ...base, state: 'ready', text: `${formatSessionDate(next.sessionDate)} · ${teams(next)}`, detail: registration(next, input.now), tone: 'neutral' }
}

/** Every line, in display order. A line that has nothing to say (no coming pair night) is left out. */
export function buildTonightLines(input: TonightInput): StatusLine[] {
  const pair = sessionPairNight(input)
  return [runLine(input, pair), pairsLine(input, pair), courtsLine(input, pair), resultsLine(input)].filter((l): l is StatusLine => l !== null)
}
