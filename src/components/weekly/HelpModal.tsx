import React, { useRef } from 'react'
import { X } from 'lucide-react'
import { useBackdropClose } from '@/hooks/useBackdropClose'
import { useDialogBehavior } from '@/hooks/useDialogBehavior'
import { IconButton } from '@/components/ui/IconButton'

const TOPICS: { title: string; body: string }[] = [
  {
    title: 'Week',
    body: 'The screen opens on the first week with no saved results. A tick and a number on a week button mean that week already has results for that many players. Saving over them asks first.',
  },
  {
    title: 'Seating',
    body: 'Tap a name in the roster (sorted by name) to seat that player in the next open slot. Being seated means they attended. Tap in finishing order: the 1st and 2nd players tapped are the winning team, the 3rd and 4th are the runners-up, then the next court starts. Courts are added automatically. Tap an empty slot first to choose exactly where the next player goes. On a phone, the "Next" line above the roster says where the next tap goes.',
  },
  {
    title: 'Search',
    body: 'Type part of a name to filter the roster. Press Enter to seat the only match. The search clears after each seat, ready for the next name.',
  },
  {
    title: 'Swap',
    body: 'Tap a seated player (on the court or dimmed in the roster), then tap another seated player. The two trade places and each takes the points of the slot they land in. "Swap 1st/2nd" on a court flips its two teams in one tap; the points stay with the places.',
  },
  {
    title: 'Move',
    body: 'Tap a seated player, then tap an empty slot, on any court. They move there and their old slot opens up. Tap the same player again, or Cancel, to back out.',
  },
  {
    title: 'Remove',
    body: 'Press the X on a seated player, or Remove in the bar that appears after tapping them. Removing means the player did not attend that week. Undo in the message that appears puts them back. They are marked absent when you save.',
  },
  {
    title: 'Quick add',
    body: 'Type a new name in "Quick add player" and press Add. The player is created and seated straight away; the result shows under the field.',
  },
  {
    title: 'Select All',
    body: 'Seats the whole roster in roster order. You are asked first when that is more than 8 players or when anyone is already seated, because it replaces the current placement and resets points to their defaults.',
  },
  {
    title: 'Reset Courts',
    body: 'Sends every player back to the roster after you confirm. Saved results stay as they are until you press Save.',
  },
  {
    title: 'Points and saving',
    body: 'Each team has one points value shared by both partners: type a number, or use minus and plus to step by 1. Courts with fewer than four players are allowed, but you are asked to confirm. Save writes attendance and points for the week and recomputes the leaderboard. If someone else saved the same week since you opened it, you are asked before anything is overwritten.',
  },
  {
    title: 'Unsaved changes',
    body: 'Until you save, the bar at the bottom says "Unsaved changes" and this device keeps your seating. If the page reloads or you leave, opening the same week again offers to restore it.',
  },
]

/** Bottom sheet on a phone, centred dialog from sm. Escape, focus trap, scroll lock and focus return via useDialogBehavior. */
export const HelpModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  useDialogBehavior(open, panelRef, onClose, { initialFocusRef: closeRef })
  const backdrop = useBackdropClose(onClose)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ground/90 p-0 sm:items-center sm:p-4" {...backdrop}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-help-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-2xl border border-line bg-surface outline-none sm:rounded-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="entry-help-title" className="text-lg font-bold text-ink">
            How weekly entry works
          </h2>
          <IconButton ref={closeRef} label="Close help" icon={X} tone="secondary" onClick={onClose} />
        </header>
        <dl className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
          {TOPICS.map((t) => (
            <div key={t.title}>
              <dt className="text-base font-bold text-ink">{t.title}</dt>
              <dd className="mt-1 text-base text-ink-soft">{t.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
