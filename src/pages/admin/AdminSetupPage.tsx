import { useMemo } from 'react'
import { CourtAssignmentsSettings } from '@/components/admin/CourtAssignmentsSettings'
import { EventScheduleSection } from '@/components/admin/EventScheduleSection'
import { PairNightsPanel } from '@/components/admin/PairNightsPanel'
import { LoadingState } from '@/components/ui/LoadingState'
import { useEventSettings } from '@/hooks/useEventSettings'
import { usePairNightsAdmin } from '@/hooks/usePairNightsAdmin'
import { useRsvp } from '@/hooks/useRsvp'
import { useAdminContext } from './adminContext'

export function AdminSetupPage() {
  const { toasts } = useAdminContext()
  const { settings, loading, error, update, refetch } = useEventSettings()
  const pairNights = usePairNightsAdmin()
  // Who is confirmed for the coming run, so lowering the capacity can say who moves to the waitlist.
  const rsvp = useRsvp({ isAdmin: true, settings })
  const confirmed = rsvp.sessionDate ? { sessionDate: rsvp.sessionDate, count: rsvp.inCount } : null
  const pairNightDates = useMemo(
    () => pairNights.nights.filter((n) => n.format === 'fixed_pairs').map((n) => n.sessionDate),
    [pairNights.nights],
  )

  if (loading) return <LoadingState label="Loading the saved settings…" />
  return (
    <>
      <EventScheduleSection settings={settings} error={error} onRetry={() => void refetch()} update={update} toast={toasts.push} confirmed={confirmed} />
      <PairNightsPanel admin={pairNights} toast={toasts.push} />
      <CourtAssignmentsSettings eventSettings={settings} toast={toasts.push} pairNightDates={pairNightDates} now={pairNights.now} />
    </>
  )
}
