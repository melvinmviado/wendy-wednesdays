import { Link } from 'react-router'
import { CalendarClock, Handshake, History } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { buttonClass } from '@/components/ui/Button'
import { formatEventDateTime } from '@/lib/datetime'
import { getScheduleTimestamps, SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'
import type { BoardTiming } from '@/utils/publicCourtView'

interface BoardEmptyStateProps {
  sessionDate: string
  timing: BoardTiming
  /** A Fixed Pairing Night never gets a board. */
  pairNight: boolean
}

/** No published board: why, by case (a pair night, an old run, a run still ahead, or this week's run). */
export function BoardEmptyState({ sessionDate, timing, pairNight }: BoardEmptyStateProps) {
  if (pairNight) {
    return (
      <EmptyState
        icon={Handshake}
        title="Fixed Pairing Night: no starting courts."
        action={<Link to="/" className={buttonClass({ variant: 'secondary' })}>See the teams</Link>}
      >
        Teams play together all night. The teams are on the Fixed Pairing tab of the home page.
      </EmptyState>
    )
  }
  if (timing === 'past') {
    return <EmptyState icon={History} title="No courts were posted for this run." />
  }
  if (timing === 'future') {
    // The built-in cutoff (Tue 8 PM); an organizer can still publish later than that.
    const cutoff = formatEventDateTime(getScheduleTimestamps(sessionDate).cutoffAt.toISOString(), SESSION_TIME_ZONE)
    return (
      <EmptyState icon={CalendarClock} title="Courts for this run aren't posted yet.">
        They go up after RSVP closes ({cutoff}) and the organizer publishes them.
      </EmptyState>
    )
  }
  return (
    <EmptyState icon={CalendarClock} title="Courts are posted once RSVP closes and the organizer publishes.">
      This page updates by itself: keep it open.
    </EmptyState>
  )
}
