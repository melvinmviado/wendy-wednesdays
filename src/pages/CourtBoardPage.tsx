import { useEffect } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { CalendarX2 } from 'lucide-react'
import { PublicCourtBoard } from '../components/courtboard/PublicCourtBoard'
import { TvCourtBoard } from '../components/courtboard/TvCourtBoard'
import { PublicTopNav } from '../components/PublicTopNav'
import { buttonClass } from '../components/ui/Button'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useMyPlayer } from '../hooks/useMyPlayer'
import { usePairNights } from '../hooks/usePairNights'
import { courtBoardPath } from '../lib/publicCourtBoard'
import { formatSessionDate, getSessionDate } from '../utils/rsvpSchedule'

/** A run is identified by its date: /events/2026-11-25/courts. Anything that is not a Wednesday is not a run. */
export function runDateFrom(id: string | undefined): string | null {
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(id)) return null
  const d = new Date(`${id}T12:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === id && d.getUTCDay() === 3 ? id : null
}

/** Set on boards opened through /courts: a TV left on moves to the next run by itself. */
interface FollowState {
  follow?: boolean
}

/**
 * /courts (and /courts?tv=1): the current run's board. The link and QR code that never go stale.
 * Auth returns land on "/", never here, so no sign-in flow is affected.
 */
export function CurrentCourtsRedirect() {
  const { search } = useLocation()
  return <Navigate replace to={`${courtBoardPath(getSessionDate(new Date()))}${search}`} state={{ follow: true } satisfies FollowState} />
}

/** /events/:id (a cut-off board link): to that run's courts. */
export function EventCourtsRedirect() {
  const { id } = useParams()
  const { search } = useLocation()
  return <Navigate replace to={`/events/${id ?? ''}/courts${search}`} />
}

/** Public Court Board at /events/:id/courts; TV mode with ?tv=1. */
export function CourtBoardPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const me = useMyPlayer()
  // The pair nights also give a server-corrected clock, used to tell an old run from this week's.
  const pairs = usePairNights()
  const sessionDate = runDateFrom(id)
  const tv = params.get('tv') === '1'
  const follow = !!(location.state as FollowState | null)?.follow
  const current = getSessionDate(pairs.now)

  useDocumentTitle(sessionDate ? `Courts · ${formatSessionDate(sessionDate)} · Wendy Wednesdays` : 'Courts · Wendy Wednesdays')

  // Follow the run in both directions once the server clock is known: a TV whose own clock runs
  // fast lands on next week's run and must come back (RV-P-06)
  useEffect(() => {
    if (follow && sessionDate && !pairs.loading && current !== sessionDate) {
      navigate(`${courtBoardPath(current)}${location.search}`, { replace: true, state: { follow: true } satisfies FollowState })
    }
  }, [follow, sessionDate, pairs.loading, current, navigate, location.search])

  if (!sessionDate) {
    return (
      <div className="min-h-screen bg-ground text-ink">
        <PublicTopNav />
        <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-12 sm:px-6">
          <CalendarX2 className="h-8 w-8 text-muted" aria-hidden="true" />
          <h1 className="text-3xl font-black tracking-tight">No run on that date</h1>
          <p className="text-ink-soft">Courts are posted for Wednesday runs only. That link doesn't point to one.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/courts" className={buttonClass({ variant: 'primary' })}>See this week's courts</Link>
            <Link to="/" className={buttonClass({ variant: 'secondary' })}>Back to the leaderboard</Link>
          </div>
        </main>
      </div>
    )
  }
  const pairNight = pairs.nights.some((n) => n.sessionDate === sessionDate && n.format === 'fixed_pairs')
  return tv ? (
    <TvCourtBoard sessionDate={sessionDate} />
  ) : (
    <PublicCourtBoard sessionDate={sessionDate} myPlayerId={me?.id ?? null} now={pairs.now} pairNight={pairNight} />
  )
}
