import { Link, useSearchParams } from 'react-router'
import { Handshake } from 'lucide-react'
import { CourtBoardEditor } from '@/components/courts/CourtBoardEditor'
import { RunDatePicker } from '@/components/courts/RunDatePicker'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingState } from '@/components/ui/LoadingState'
import { useEventSettings } from '@/hooks/useEventSettings'
import { usePairNights } from '@/hooks/usePairNights'
import { parseRunDate, tonightsRun } from '@/utils/runDates'
import { formatSessionDate, getScheduleTimestamps, getSessionDate, getSessionTimeZone } from '@/utils/rsvpSchedule'
import { ADMIN_ROUTES } from './adminRoutes'
import { useAdminContext } from './adminContext'

/** Court assignments: edit, publish and review the starting courts of a run (the coming one unless ?date= says otherwise). */
export function AdminCourtsPage() {
  const { toasts } = useAdminContext()
  const { settings, loading } = useEventSettings()
  // The server-corrected clock (falls back to this device's when there are no pair nights to read it from).
  const { nights, now } = usePairNights()
  const [params] = useSearchParams()

  // Wait for the event settings: they decide which run is "the coming run".
  if (loading) return <LoadingState label="Loading…" />
  const comingRun = getSessionDate(now, settings)
  const raw = params.get('date')
  const asked = parseRunDate(raw)
  const sessionDate = asked ?? comingRun
  const pairNight = nights.some((n) => n.sessionDate === sessionDate && n.format === 'fixed_pairs')

  return (
    <section aria-labelledby="courts-run" className="flex flex-col gap-3">
      <h2 id="courts-run" className="text-lg font-bold text-ink">Run on {formatSessionDate(sessionDate)}</h2>
      <RunDatePicker sessionDate={sessionDate} comingRun={comingRun} tonight={tonightsRun(now, comingRun)} ignored={raw !== null && !asked ? raw : null} />
      {pairNight ? (
        <EmptyState icon={Handshake} title="Fixed Pairing Night: no starting courts">
          Teams of two play this night, so no court board is generated for it. Manage the teams on the{' '}
          <Link to={ADMIN_ROUTES.event} className="font-semibold text-ink underline underline-offset-2">Event page</Link>.
        </EmptyState>
      ) : (
        <CourtBoardEditor
          key={sessionDate}
          sessionDate={sessionDate}
          timeZone={getSessionTimeZone(sessionDate, settings)}
          lockAt={getScheduleTimestamps(sessionDate, settings).cutoffAt}
          now={now}
          toast={toasts.push}
        />
      )}
    </section>
  )
}
