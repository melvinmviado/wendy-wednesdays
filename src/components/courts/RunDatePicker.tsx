import { useId } from 'react'
import { useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { selectClass } from '@/components/ui/Field'
import { nearbyRuns, shiftRunDate } from '@/utils/runDates'
import { formatSessionDate } from '@/utils/rsvpSchedule'

interface RunDatePickerProps {
  /** The run on screen. */
  sessionDate: string
  /** The run the page opens on without ?date=. */
  comingRun: string
  /** Tonight's run after the page rolled over to next week, else null. */
  tonight: string | null
  /** A ?date= value that wasn't a Wednesday, so the coming run is shown instead. */
  ignored: string | null
}

/** Previous / next run, a list of nearby Wednesdays, and shortcuts back to tonight or the coming run. All set ?date=. */
export function RunDatePicker({ sessionDate, comingRun, tonight, ignored }: RunDatePickerProps) {
  const [params, setParams] = useSearchParams()
  const selectId = useId()
  const go = (date: string) => {
    const next = new URLSearchParams(params)
    if (date === comingRun) next.delete('date')
    else next.set('date', date)
    setParams(next)
  }
  const label = (d: string) =>
    `${formatSessionDate(d)}${d === comingRun ? ' (coming run)' : d === tonight ? ' (tonight)' : ''}`

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <IconButton label="Previous run" icon={ChevronLeft} tone="secondary" onClick={() => go(shiftRunDate(sessionDate, -1))} />
        <label htmlFor={selectId} className="sr-only">Run</label>
        <select id={selectId} value={sessionDate} onChange={(e) => go(e.target.value)} className={`${selectClass} max-w-64`}>
          {nearbyRuns(comingRun, 8, 4, sessionDate).map((d) => (
            <option key={d} value={d}>{label(d)}</option>
          ))}
        </select>
        <IconButton label="Next run" icon={ChevronRight} tone="secondary" onClick={() => go(shiftRunDate(sessionDate, 1))} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tonight && tonight !== sessionDate && (
          <Button variant="primary" onClick={() => go(tonight)}>Tonight's run ({formatSessionDate(tonight)})</Button>
        )}
        {sessionDate !== comingRun && (
          <Button onClick={() => go(comingRun)}>Back to the coming run</Button>
        )}
        {ignored && (
          <p role="status" className="text-sm text-ink-soft">"{ignored}" isn't a Wednesday, so this is the coming run.</p>
        )}
      </div>
    </div>
  )
}
