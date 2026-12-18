import { Crosshair } from 'lucide-react'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import { ordinal } from '@/utils/weekEntryHelpers'

/**
 * One sticky line above the roster on narrow containers, where the courts are off-screen:
 * where the next tap goes, and where the last player landed. Hidden once courts and roster sit
 * side by side. Screen readers get the same through the screen's live region.
 */
export function NextSeatIndicator({ nextTarget, announcement }: Pick<WeeklyEntry, 'nextTarget' | 'announcement'>) {
  const { courtNumber, teamPlace, targeted } = nextTarget
  return (
    <div className="sticky top-[calc(var(--spacing-admin-header)+0.5rem)] z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md shadow-ground @3xl:hidden" aria-hidden="true">
      <span className="flex items-center gap-1.5 font-semibold text-ink">
        <Crosshair className="h-4 w-4 shrink-0 text-brand-hover" />
        Next: Court {courtNumber} · {ordinal(teamPlace)} place team{targeted ? ' (selected)' : ''}
      </span>
      {announcement && <span className="truncate text-ink-soft">Last: {announcement}</span>}
    </div>
  )
}
