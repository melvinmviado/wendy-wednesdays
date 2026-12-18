import type { EventSettings, EventSettingsError, EventSettingsInput, EventSettingsResult } from '@/lib/eventSettings'
import { Alert } from '@/components/ui/Alert'
import { EventSettingsPanel } from './EventSettingsPanel'

interface EventScheduleSectionProps {
  settings: EventSettings | null
  /** The last load failed. With no settings in memory, the form is not shown at all. */
  error: EventSettingsError | null
  onRetry: () => void
  update: (input: EventSettingsInput) => Promise<EventSettingsResult<EventSettings>>
  toast: (kind: 'success' | 'error', message: string) => void
  confirmed?: { sessionDate: string; count: number } | null
}

/**
 * Setup's first section. If what is saved couldn't be read, an empty form would claim "nothing
 * saved" and a save would overwrite a row the admin never saw, so only the error and Try again show.
 */
export function EventScheduleSection({ settings, error, onRetry, update, toast, confirmed }: EventScheduleSectionProps) {
  return (
    <section aria-labelledby="schedule-heading" className="flex flex-col gap-3">
      <h2 id="schedule-heading" className="text-lg font-bold text-ink">Event &amp; RSVP schedule</h2>
      {error && !settings ? (
        <Alert tone="error" title="Couldn't load what is saved" onRetry={onRetry}>
          The schedule form stays hidden until the saved settings load, so nothing is overwritten by mistake. {error.message}
        </Alert>
      ) : (
        <>
          {error && (
            <Alert tone="warning" title="Couldn't refresh the saved settings. They may be out of date." onRetry={onRetry}>{error.message}</Alert>
          )}
          <EventSettingsPanel settings={settings} update={update} toast={toast} confirmed={confirmed} />
        </>
      )}
    </section>
  )
}
