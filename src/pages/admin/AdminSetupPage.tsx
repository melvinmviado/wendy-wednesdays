import { useMemo } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { CourtAssignmentsSettings } from '../../components/admin/CourtAssignmentsSettings'
import { EventSettingsPanel } from '../../components/admin/EventSettingsPanel'
import { PairNightsPanel } from '../../components/admin/PairNightsPanel'
import { useEventSettings } from '../../hooks/useEventSettings'
import { usePairNightsAdmin } from '../../hooks/usePairNightsAdmin'
import { useAdminContext } from './adminContext'

export function AdminSetupPage() {
  const { toasts } = useAdminContext()
  const { settings, loading, error, update, refetch } = useEventSettings()
  const pairNights = usePairNightsAdmin()
  const pairNightDates = useMemo(
    () => pairNights.nights.filter((n) => n.format === 'fixed_pairs').map((n) => n.sessionDate),
    [pairNights.nights],
  )

  if (loading) {
    return (
      <p role="status" className="flex items-center gap-2 text-ink-soft">
        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> Loading the saved settings…
      </p>
    )
  }
  return (
    <>
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-brand bg-brand-soft p-4 text-sm text-ink">
          <AlertTriangle className="h-5 w-5 shrink-0 text-brand-hover" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">Couldn't load the saved settings.</p>
            <p className="text-ink-soft">{error.message}</p>
          </div>
          <button type="button" onClick={() => void refetch()} className="min-h-11 cursor-pointer rounded-lg border border-line px-3 font-semibold hover:bg-raised">
            Try again
          </button>
        </div>
      )}
      <EventSettingsPanel settings={settings} update={update} toast={toasts.push} />
      <PairNightsPanel admin={pairNights} toast={toasts.push} />
      <CourtAssignmentsSettings eventSettings={settings} toast={toasts.push} pairNightDates={pairNightDates} />
    </>
  )
}
