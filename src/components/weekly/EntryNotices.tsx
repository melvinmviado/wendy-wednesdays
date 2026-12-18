import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import { formatDraftTime } from '@/utils/weekDraft'

/** The notices above the board: a stored draft to restore, a week saved elsewhere, legacy placements, load errors. */
export function EntryNotices({ w }: { w: WeeklyEntry }) {
  const { draftOffer, staleWeek, legacyPlacedCount, errorMsg, loadFailed } = w
  return (
    <>
      {draftOffer && (
        <Alert tone="warning" title={`Restore unsaved Week ${draftOffer.week} from ${formatDraftTime(draftOffer.savedAt)}?`}>
          <p>
            This device kept seating that was never saved. Restore it to keep working on it, or discard it. Editing the board
            instead discards it.
          </p>
          {/* The board shows the saved seating while the offer is open (RV-E-09) */}
          {w.attendedCount > 0 && (
            <p className="mt-2 font-semibold text-ink">
              Week {draftOffer.week} has saved results ({w.attendedCount} players), possibly newer than this copy. Restoring
              replaces them when you save.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" onClick={w.restoreDraft}>
              Restore
            </Button>
            <Button onClick={w.discardDraft}>Discard</Button>
          </div>
        </Alert>
      )}

      {staleWeek !== null && (
        <Alert tone="warning" title={`Week ${staleWeek} was saved somewhere else`} onRetry={w.reloadWeek} retryLabel={`Reload Week ${staleWeek}`}>
          Reload shows the saved version and drops the changes on this screen. Saving again replaces the other save.
        </Alert>
      )}

      {legacyPlacedCount > 0 && (
        <Alert tone="warning">
          <p>
            {legacyPlacedCount} {legacyPlacedCount === 1 ? 'player was' : 'players were'} marked as attended without a court. They have
            been placed on courts: please check.
          </p>
          <Button size="md" variant="quiet" className="mt-2 -ml-3" onClick={w.dismissLegacyNotice}>
            Dismiss
          </Button>
        </Alert>
      )}

      {errorMsg && (
        <Alert tone="error" onRetry={loadFailed ? () => void w.retryLoad() : undefined}>
          {errorMsg}
        </Alert>
      )}
    </>
  )
}
