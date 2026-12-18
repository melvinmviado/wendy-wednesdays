import { Link } from 'react-router'
import { History } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { buttonClass } from '@/components/ui/Button'
import type { BoardTiming } from '@/utils/publicCourtView'
import { boardClock } from './UpdatedLine'

interface BoardHeaderProps {
  /** "Wed, Dec 23" */
  day: string
  timing: BoardTiming
  /** The current run is today, so the link says "Tonight's courts". */
  tonight: boolean
  /** The last good copy, when the latest refresh failed. */
  staleSince: Date | null
}

/** "Courts · Wed, Dec 23", a banner when this is an old run, and a notice when the board may be out of date. */
export function BoardHeader({ day, timing, tonight, staleSince }: BoardHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      {timing === 'past' && (
        <div role="status" className="flex flex-col gap-3 rounded-xl border border-warn/50 bg-warn/10 p-4 text-sm text-ink sm:flex-row sm:items-center print:hidden">
          <History className="h-5 w-5 shrink-0 text-warn" aria-hidden="true" />
          <p className="min-w-0 flex-1">
            <span className="font-semibold">This was the {day} run.</span> These aren't this week's courts.
          </p>
          <Link to="/courts" className={buttonClass({ variant: 'secondary', className: 'shrink-0 self-start sm:self-auto' })}>
            {tonight ? "Tonight's courts" : "This week's courts"}
          </Link>
        </div>
      )}
      <h1 className="text-4xl font-black tracking-tight text-ink print:text-2xl">
        Courts <span className="text-ink-soft">·</span> {day}
      </h1>
      {staleSince && (
        <Alert tone="warning" className="print:hidden">
          Can't reach the server. Showing the courts from {boardClock(staleSince)}; reconnecting…
        </Alert>
      )}
    </header>
  )
}
