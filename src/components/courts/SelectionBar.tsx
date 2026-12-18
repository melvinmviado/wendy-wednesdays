import React from 'react'
import { Armchair, UserX, X } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import type { BoardEntry } from '@/utils/courtBoardModel'

interface SelectionBarProps {
  selected: BoardEntry
  /** To "Sitting out / alternates": still on the board, ready to swap back in. */
  onRemove: () => void
  /** Off the board entirely: for someone who isn't coming. */
  onTakeOff: () => void
  onCancel: () => void
}

// Phones get one row of short labels; the accessible names stay the full ones.
const action = buttonClass({ variant: 'secondary', className: 'min-w-0 px-2 sm:px-4' })

/** Stays in view at the bottom while a player is selected: what a tap does next, and the two ways off a court. */
export const SelectionBar: React.FC<SelectionBarProps> = ({ selected, onRemove, onTakeOff, onCancel }) => (
  <div
    role="region"
    aria-label="Selected player"
    className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-30 flex flex-col gap-2 rounded-xl border border-ink bg-surface p-2 shadow-lg sm:flex-row sm:items-center sm:p-3"
  >
    <p role="status" className="min-w-0 truncate text-sm text-ink sm:flex-1 sm:whitespace-normal">
      <span className="font-bold">{selected.name}</span> selected.{' '}
      {selected.seat ? 'Tap another player to swap, or an empty seat to move.' : 'Tap a player on a court to swap, or an empty seat to put them on.'}
    </p>
    <div className={`grid gap-2 ${selected.seat ? 'grid-cols-3' : 'grid-cols-2'} sm:flex`}>
      {selected.seat && (
        <button type="button" onClick={onRemove} aria-label="Move to sitting out" title="Keeps them as an alternate" className={action}>
          <Armchair className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate"><span className="sm:hidden">Sit out</span><span className="hidden sm:inline">Move to sitting out</span></span>
        </button>
      )}
      <button type="button" onClick={onTakeOff} aria-label="Not coming: remove from the board" title="Takes them off the board entirely" className={action}>
        <UserX className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate"><span className="sm:hidden">Not coming</span><span className="hidden sm:inline">Not coming: remove</span></span>
      </button>
      <button type="button" onClick={onCancel} aria-label="Cancel selection" className={action}>
        <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Cancel</span>
      </button>
    </div>
  </div>
)
