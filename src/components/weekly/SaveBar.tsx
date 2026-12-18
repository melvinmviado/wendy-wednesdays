import { Save } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * Sticky save bar. Admin pages have no RSVP dock, so it only clears the safe area. One row on a
 * phone with a short label; the full label once the container is wide enough.
 */
export function SaveBar({ w }: { w: Pick<WeeklyEntry, 'selectedWeek' | 'attendedCount' | 'courtCount' | 'saving' | 'loadingWeek' | 'loadFailed' | 'isDirty' | 'handleSaveWeek'> }) {
  const { selectedWeek, attendedCount, courtCount, saving, loadingWeek, loadFailed, isDirty, handleSaveWeek } = w
  return (
    <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-20 w-full">
      <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface p-2 pl-3 shadow-lg shadow-ground @xl:p-3 @xl:pl-4">
        <p className="min-w-0 text-sm text-ink-soft @xl:text-base">
          <strong className="text-ink">Week {selectedWeek}</strong>: {plural(attendedCount, 'player')}, {plural(courtCount, 'court')}
          {isDirty && (
            <span className="mt-0.5 flex items-center gap-1.5 font-semibold text-warn @xl:mt-0 @xl:ml-2 @xl:inline-flex">
              <span className="h-2 w-2 shrink-0 rounded-full bg-warn" aria-hidden="true" />
              Unsaved changes
            </span>
          )}
        </p>
        <Button
          variant="primary"
          size="lg"
          className="shrink-0"
          busy={saving}
          disabled={loadingWeek || loadFailed}
          onClick={() => void handleSaveWeek()}
        >
          {!saving && <Save className="h-5 w-5" aria-hidden="true" />}
          <span className="@xl:hidden">{saving ? 'Saving…' : `Save Week ${selectedWeek}`}</span>
          <span className="hidden @xl:inline">{saving ? 'Saving court results…' : `Save Week ${selectedWeek} & Compute Leaderboard`}</span>
        </Button>
      </div>
    </div>
  )
}
