import React from 'react'
import { X } from 'lucide-react'
import type { CourtData } from '@/types/leaderboard'
import { IconButton } from '@/components/ui/IconButton'

type Slot = CourtData['slots'][number]

interface SlotCellProps {
  slot: Slot
  place: 1 | 2
  courtNumber: number
  isTargeted: boolean
  isPicked: boolean
  isNext: boolean
  onTap: () => void
  onRemove: () => void
}

/** The slot's accessible name: court, place and points, plus its state. */
export function slotLabel({ slot, place, courtNumber, isTargeted, isNext }: Pick<SlotCellProps, 'slot' | 'place' | 'courtNumber' | 'isTargeted' | 'isNext'>): string {
  const where = `Court ${courtNumber}, ${place === 1 ? '1st' : '2nd'} place team, ${slot.points} ${slot.points === 1 ? 'point' : 'points'}`
  if (slot.playerId) return `${slot.playerName}, ${where}`
  const state = isTargeted ? ', selected for the next player' : isNext ? ', next to fill' : ''
  return `Empty slot, ${where}${state}`
}

// One player position on a court: seated, picked for swap/move, targeted, next in order, or open.
// The slot is a real button; Remove sits beside it, never inside it.
export const SlotCell: React.FC<SlotCellProps> = ({ slot, place, courtNumber, isTargeted, isPicked, isNext, onTap, onRemove }) => {
  const isFilled = Boolean(slot.playerId)
  const ordinal = place === 1 ? '1st' : '2nd'
  const medal = place === 1 ? 'bg-gold text-ground' : 'bg-silver text-ground'
  const state = isPicked
    ? 'border-gold bg-raised ring-2 ring-gold'
    : isFilled
    ? 'border-line bg-raised hover:bg-line'
    : isTargeted
    ? 'border-brand-hover bg-brand-soft ring-2 ring-brand-hover'
    : isNext
    ? 'border-dashed border-brand-hover bg-ground hover:bg-surface'
    : 'border-dashed border-line bg-ground hover:bg-surface'

  return (
    <div className={`flex min-h-16 items-center gap-1 rounded-lg border transition-colors ${state}`}>
      <button
        type="button"
        onClick={onTap}
        aria-pressed={isFilled ? isPicked : undefined}
        aria-label={slotLabel({ slot, place, courtNumber, isTargeted, isNext })}
        className="flex min-h-16 min-w-0 flex-1 select-none items-center gap-2.5 rounded-lg p-2.5 text-left cursor-pointer"
      >
        <span className={`flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-sm font-black ${medal}`}>{ordinal}</span>
        <span className="min-w-0 flex-1">
          {isFilled ? (
            <>
              <span className="block truncate text-base font-bold text-ink">{slot.playerName}</span>
              <span className="block text-sm text-muted tabular-nums">
                {isPicked ? 'Tap another slot to swap or move' : `Partner ${slot.playerIndex}, ${slot.points} pts`}
              </span>
            </>
          ) : (
            <span className={`block truncate text-sm font-semibold ${isTargeted || isNext ? 'text-brand-hover' : 'text-muted'}`}>
              {isTargeted ? 'Selected Target' : isNext ? `Next: ${ordinal} Place` : `Partner ${slot.playerIndex}`}
            </span>
          )}
        </span>
      </button>
      {isFilled && (
        <IconButton
          label={`Remove ${slot.playerName} from Court ${courtNumber}`}
          title="Remove from court (did not attend)"
          icon={X}
          tone="secondary"
          className="mr-2"
          onClick={onRemove}
        />
      )}
    </div>
  )
}
