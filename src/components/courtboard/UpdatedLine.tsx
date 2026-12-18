import { formatEventDateTime } from '@/lib/datetime'
import { SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'

/** "7:42 PM EST" in the club's zone. */
export const boardClock = (d: Date) => formatEventDateTime(d.toISOString(), SESSION_TIME_ZONE).split(', ').slice(-1)[0]

interface UpdatedLineProps {
  updatedAt: Date | null
  live: boolean
  stale: boolean
  className?: string
  /** Size of the "Live" dot (TV mode makes it visible from across the gym). */
  dotClassName?: string
}

/** "Updated 7:42 PM EST · Live": when the page last confirmed it matches the server. */
export function UpdatedLine({ updatedAt, live, stale, className = '', dotClassName = 'h-2 w-2' }: UpdatedLineProps) {
  if (!updatedAt) return null
  return (
    <footer className={`flex flex-wrap items-center gap-2 text-sm text-muted ${className}`}>
      <span>Updated {boardClock(updatedAt)}</span>
      {stale ? (
        <span className="font-semibold text-brand-hover">· Can't reach the server; retrying</span>
      ) : live ? (
        <span className="inline-flex items-center gap-1.5 print:hidden">
          <span aria-hidden="true">·</span>
          <span className={`rounded-full bg-ok motion-safe:animate-pulse ${dotClassName}`} aria-hidden="true" />
          <span>Live</span>
        </span>
      ) : null}
    </footer>
  )
}
