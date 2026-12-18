import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import type { EventSettings } from '@/lib/eventSettings'
import { isSupabaseConfigured } from '@/lib/supabase'
import { adminCourtsHref } from '@/components/courts/courtLinks'
import { Alert } from '@/components/ui/Alert'
import { LoadingState } from '@/components/ui/LoadingState'
import { useCourtSettings } from '@/hooks/useCourtSettings'
import type { ToastOptions } from '@/hooks/useToasts'
import { formatSessionDate, getScheduleTimestamps, getSessionDate, getSessionTimeZone } from '@/utils/rsvpSchedule'
import { CourtRangeForm } from './CourtRangeForm'
import { GenerateBoardSection } from './GenerateBoardSection'

interface CourtAssignmentsSettingsProps {
  eventSettings: EventSettings | null
  toast: (kind: 'success' | 'error', message: string, options?: ToastOptions) => unknown
  /** Fixed Pairing Nights: no board is generated for them (the cron job skips them too). */
  pairNightDates?: string[]
  /** The server-corrected clock, when the page has one; otherwise this device's, re-read every 30 s. */
  now?: Date
}

/** Starting courts for the coming run: the court numbers, auto-publish, and "Generate now". */
export const CourtAssignmentsSettings: React.FC<CourtAssignmentsSettingsProps> = ({ eventSettings, toast, pairNightDates = [], now: serverNow }) => {
  const navigate = useNavigate()
  const [deviceNow, setDeviceNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setDeviceNow(new Date()), 30_000) // the cutoff passing enables "Generate now"
    return () => clearInterval(id)
  }, [])
  const now = serverNow ?? deviceNow

  const sessionDate = getSessionDate(now, eventSettings)
  const { cutoffAt } = getScheduleTimestamps(sessionDate, eventSettings)
  const { snapshot, loading, error, refetch, save, generate } = useCourtSettings(sessionDate)
  const settings = snapshot?.settings ?? null
  const pairNight = pairNightDates.includes(sessionDate)
  const reviewTo = adminCourtsHref(sessionDate)

  return (
    <section aria-labelledby="courts-heading" className="flex flex-col gap-3">
      <div>
        <h2 id="courts-heading" className="text-lg font-bold text-ink">Starting courts</h2>
        <p className="text-sm text-ink-soft">For the run on {formatSessionDate(sessionDate)}.</p>
      </div>

      {loading && <LoadingState label="Loading the court settings…" />}
      {error && (
        <Alert tone="error" title="Couldn't load the court settings." onRetry={() => void refetch()}>{error.message}</Alert>
      )}

      {snapshot && (
        <>
          <CourtRangeForm
            key={`${sessionDate}|${settings?.sessionDate}|${settings?.courtNumbers.join(',')}|${settings?.autoPublish}`}
            settings={settings}
            inherited={snapshot.inherited}
            save={save}
            toast={toast}
          />
          {pairNight ? (
            <p className="rounded-xl border border-line bg-surface p-4 text-sm text-ink-soft sm:p-6">
              {formatSessionDate(sessionDate)} is a Fixed Pairing Night: teams register on their own, so no starting-court
              board is generated for it. The court numbers above still apply to the next regular run.
            </p>
          ) : (
            <GenerateBoardSection
              meta={snapshot.meta}
              hasRange={!!settings}
              autoPublish={settings?.autoPublish ?? false}
              lockAt={cutoffAt}
              now={now}
              timeZone={getSessionTimeZone(sessionDate, eventSettings)}
              databaseReady={isSupabaseConfigured}
              generate={generate}
              toast={toast}
              review={{ to: reviewTo, open: () => navigate(reviewTo) }}
            />
          )}
        </>
      )}
    </section>
  )
}
