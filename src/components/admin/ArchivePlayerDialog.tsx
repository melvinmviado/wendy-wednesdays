import React, { type RefObject } from 'react'
import type { PlayerScore } from '../../types/leaderboard'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'

interface ArchivePlayerDialogProps {
  player: PlayerScore
  /** Resolves to the data layer's result: a failure keeps the dialog open with the message. */
  onConfirm: () => Promise<{ ok: true } | { ok: false; error: { message: string } }>
  onClose: () => void
  /** Focus lands here after an archive: the row that opened the dialog has left the list. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/** Confirms an archive. Busy while it runs; closes only when it worked, otherwise shows the error inline. */
export const ArchivePlayerDialog: React.FC<ArchivePlayerDialogProps> = ({ player, onConfirm, onClose, returnFocusRef }) => (
  <ConfirmDialog
    open
    returnFocusRef={returnFocusRef}
    title={`Archive ${player.name}?`}
    tone="danger"
    confirmLabel="Archive"
    body={
      <p className="leading-relaxed">
        They leave the leaderboard and the RSVP list. Their past results stay in Weekly Results. To bring them back, use
        Undo straight after, or Show archived and then Restore.
      </p>
    }
    onConfirm={async () => {
      const res = await onConfirm()
      if (!res.ok) throw new Error(res.error.message)
      onClose()
    }}
    onCancel={onClose}
  />
)
