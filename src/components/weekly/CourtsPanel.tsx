import React from 'react'
import { RotateCcw, ArrowLeftRight, X } from 'lucide-react'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import { Button } from '@/components/ui/Button'
import { LoadingState } from '@/components/ui/LoadingState'
import { CourtCard } from './CourtCard'

// The courts: per-court points entry, swap/move/remove, and the reset control.
export const CourtsPanel: React.FC<{ w: WeeklyEntry }> = ({ w }) => {
  const { selectedWeek, courts, pickedSlotId, loadingWeek, attendedCount, handleSlotTap, handleRemoveFromSlot, handleResetCourtAssignments } = w

  const pickedName = courts.flatMap((c) => c.slots).find((s) => s.slotId === pickedSlotId)?.playerName

  return (
    <section aria-label="Courts" className="@container flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-ink-soft">Courts</h3>
        <Button onClick={() => void handleResetCourtAssignments()} disabled={attendedCount === 0} title="Send every player back to the roster">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset Courts
        </Button>
      </div>

      {/* Always mounted so the text change is announced; empty while nobody is picked */}
      <div role="status" className={pickedSlotId ? 'sticky top-[calc(var(--spacing-admin-header)+0.5rem)] z-20' : 'sr-only'}>
        {pickedSlotId && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold bg-surface p-3 shadow-lg shadow-ground">
            <p className="flex items-center gap-2 text-base text-ink">
              <ArrowLeftRight className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
              <span>
                <strong>{pickedName}</strong>: tap another player to swap, or an empty slot to move.
              </span>
            </p>
            <div className="flex gap-2">
              <Button onClick={() => handleRemoveFromSlot(pickedSlotId)}>
                <X className="h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
              <Button onClick={() => handleSlotTap(pickedSlotId)}>Cancel</Button>
            </div>
          </div>
        )}
      </div>

      {loadingWeek ? (
        <LoadingState label={`Loading Week ${selectedWeek}…`} boxed className="py-12" />
      ) : courts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface px-4 py-12 text-center text-base text-muted">
          No one is seated yet. Tap a player in the roster below to place them on Court 1.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-2">
          {courts.map((court) => (
            <CourtCard key={court.courtNumber} court={court} w={w} />
          ))}
        </div>
      )}
    </section>
  )
}
