import React, { useRef } from 'react'
import { CheckCircle2, CircleAlert } from 'lucide-react'
import { ModalShell } from '@/components/admin/ModalShell'
import { buttonClass } from '@/components/ui/Button'

export interface SaveResult {
  status: 'success' | 'error'
  message: string
}

interface SaveResultModalProps {
  result: SaveResult | null
  weekNumber: number
  onClose: () => void
  /** Goes to the public leaderboard ("/"), so the admin can check the result. */
  onViewLeaderboard: () => void
  onRetry: () => void
}

/** The outcome of saving a week: built on ModalShell, so it is labelled, traps focus and returns it. */
export const SaveResultModal: React.FC<SaveResultModalProps> = ({ result, weekNumber, onClose, onViewLeaderboard, onRetry }) => {
  const primaryRef = useRef<HTMLButtonElement>(null)
  if (!result) return null
  const isSuccess = result.status === 'success'

  return (
    <ModalShell title={isSuccess ? `Week ${weekNumber} saved` : 'Save failed'} onClose={onClose} initialFocusRef={primaryRef}>
      <div className="mt-4 flex items-start gap-3">
        {isSuccess ? (
          <CheckCircle2 className="h-6 w-6 shrink-0 text-ok" aria-hidden="true" />
        ) : (
          <CircleAlert className="h-6 w-6 shrink-0 text-brand-hover" aria-hidden="true" />
        )}
        <p className="min-w-0 text-sm text-ink-soft wrap-break-word">{result.message}</p>
      </div>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={onClose} className={buttonClass({ variant: 'secondary', className: 'flex-1' })}>
          {isSuccess ? 'Keep editing' : 'Close'}
        </button>
        <button
          ref={primaryRef}
          type="button"
          onClick={isSuccess ? onViewLeaderboard : onRetry}
          className={buttonClass({ variant: 'primary', className: 'flex-1' })}
        >
          {isSuccess ? 'View leaderboard' : 'Try again'}
        </button>
      </div>
    </ModalShell>
  )
}
