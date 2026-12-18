import { Link } from 'react-router'
import { LayoutGrid } from 'lucide-react'
import { GenerateBoardSection } from '@/components/admin/GenerateBoardSection'
import { useCourtSettings } from '@/hooks/useCourtSettings'
import type { ToastApi } from '@/hooks/useToasts'
import { courtAssignmentsApi, type CourtAssignmentsApi } from '@/lib/courtSettings'
import { isSupabaseConfigured } from '@/lib/supabase'
import { ADMIN_ROUTES } from '@/pages/admin/adminRoutes'
import { formatSessionDate } from '@/utils/rsvpSchedule'

interface EmptyBoardProps {
  sessionDate: string
  timeZone: string
  /** The run's RSVP cutoff: Generate now opens then. */
  lockAt: Date
  now: Date
  toast: ToastApi['push']
  /** After a generate (either outcome), so the editor loads the new board. */
  onGenerated: () => Promise<unknown>
  api?: CourtAssignmentsApi
  databaseReady?: boolean
}

/** No board yet: say when it is made, and offer Generate now right here (the same control as Setup). */
export function EmptyBoard({ sessionDate, timeZone, lockAt, now, toast, onGenerated, api = courtAssignmentsApi, databaseReady = isSupabaseConfigured }: EmptyBoardProps) {
  const s = useCourtSettings(sessionDate, api)
  const generate = async (force: boolean) => {
    const result = await s.generate(force)
    await onGenerated()
    return result
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line p-6 text-center">
        <LayoutGrid className="h-8 w-8 text-muted" aria-hidden="true" />
        <p className="font-semibold text-ink">No board for {formatSessionDate(sessionDate)} yet.</p>
        <p className="text-sm text-ink-soft">
          It is generated a few minutes after RSVPs close, or with Generate now below. The court numbers are set in{' '}
          <Link to={ADMIN_ROUTES.setup} className="font-semibold text-ink underline underline-offset-2">Event setup</Link>.
        </p>
      </div>
      {s.snapshot && (
        <GenerateBoardSection
          meta={s.snapshot.meta}
          hasRange={!!s.snapshot.settings}
          autoPublish={s.snapshot.settings?.autoPublish ?? false}
          lockAt={lockAt}
          now={now}
          sessionDate={sessionDate}
          timeZone={timeZone}
          databaseReady={databaseReady}
          generate={generate}
          toast={toast}
        />
      )}
      {s.error && <p className="text-sm text-ink-soft">Couldn't check the court settings: {s.error.message}</p>}
    </div>
  )
}
