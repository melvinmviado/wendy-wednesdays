import React, { useEffect, useRef } from 'react'
import type { PlayerScore } from '../../types/leaderboard'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'

interface ArchivedNamesakePromptProps {
  player: PlayerScore
  /** How many archived players have this name (the first is offered). */
  count?: number
  busy: boolean
  onRestore: () => void
  onAddAnyway: () => void
  onCancel: () => void
}

/** "Jordan Hayes is archived. Restore them?" under the Add form, so a returning player keeps their history. */
export const ArchivedNamesakePrompt: React.FC<ArchivedNamesakePromptProps> = ({ player, count = 1, busy, onRestore, onAddAnyway, onCancel }) => {
  const restoreRef = useRef<HTMLButtonElement>(null)
  useEffect(() => restoreRef.current?.focus(), [])

  return (
    <Alert tone="warning" title={`${player.name} is archived. Restore them?`}>
      <p>Restoring puts them back on the leaderboard with their points and results. Adding creates a second player with no history.</p>
      {count > 1 && (
        <p className="mt-2 font-semibold text-ink">
          {count} archived players have this name. This one has {player.totalPoints} points over {player.weeksPlayed}{' '}
          {player.weeksPlayed === 1 ? 'week' : 'weeks'}. To restore another, use Show archived in the list below.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button ref={restoreRef} variant="primary" busy={busy} onClick={onRestore}>
          Restore {player.name}
        </Button>
        <Button disabled={busy} onClick={onAddAnyway}>
          Add anyway
        </Button>
        <Button variant="quiet" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Alert>
  )
}
