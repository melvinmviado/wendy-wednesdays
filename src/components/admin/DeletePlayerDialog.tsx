import React, { useEffect, useState, type RefObject } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { PlayerScore } from '../../types/leaderboard'
import { getPlayerScoreCount } from '../../data/players'
import { Button } from '@/components/ui/Button'
import { Field, inputClass } from '@/components/ui/Field'
import { ModalShell } from './ModalShell'
import { DeleteConsequences } from './DeleteConsequences'

interface DeletePlayerDialogProps {
  player: PlayerScore
  /** Resolves to the data layer's result: a failure keeps the dialog open with the message. */
  onConfirm: () => Promise<{ ok: true } | { ok: false; error: { message: string } }>
  /** Offered for active players. Omit for players who are already archived. */
  onArchiveInstead?: () => void
  onClose: () => void
  /** Focus lands here after a delete: the row that opened the dialog is gone. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/** Case and surrounding spaces don't matter: phones capitalise and autocorrect. */
export const deleteNameMatches = (typed: string, name: string) => typed.trim().toLowerCase() === name.trim().toLowerCase()

export const DeletePlayerDialog: React.FC<DeletePlayerDialogProps> = ({ player, onConfirm, onArchiveInstead, onClose, returnFocusRef }) => {
  const [typed, setTyped] = useState('')
  const [weeks, setWeeks] = useState<number | null>(null)
  const [countFailed, setCountFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getPlayerScoreCount(player.id).then((res) => {
      if (cancelled) return
      if (res.ok) setWeeks(res.data)
      else setCountFailed(true)
    })
    return () => {
      cancelled = true
    }
  }, [player.id])

  const matches = deleteNameMatches(typed, player.name)

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!matches || busy) return
    setBusy(true)
    setError(null)
    const res = await onConfirm()
    if (res.ok) {
      onClose()
      return
    }
    setError(res.error.message)
    setBusy(false)
  }

  return (
    <ModalShell title={`Delete ${player.name}?`} onClose={busy ? () => {} : onClose} closeOnBackdrop={false} returnFocusRef={returnFocusRef}>
      <form onSubmit={confirm} className="mt-3 flex flex-col gap-4" noValidate>
        <div className="flex gap-3 rounded-lg border border-brand bg-brand-soft p-3 text-sm text-ink">
          <AlertTriangle className="h-5 w-5 shrink-0 text-brand-hover" aria-hidden="true" />
          <DeleteConsequences weeks={weeks} countFailed={countFailed} />
        </div>

        {onArchiveInstead && (
          <p className="text-sm text-ink-soft">
            To keep their history and take them off the lists,{' '}
            <button type="button" onClick={onArchiveInstead} disabled={busy} className="min-h-11 cursor-pointer font-semibold text-ink underline">
              archive instead
            </button>
            .
          </p>
        )}

        <Field label={<>Type <span className="text-ink">{player.name}</span> to confirm</>}>
          <input
            id="delete-player-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={busy}
            className={inputClass}
          />
        </Field>

        {error && (
          <p role="alert" className="text-sm font-medium text-brand-hover wrap-break-word">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={!matches} busy={busy}>
            Delete permanently
          </Button>
        </div>
      </form>
    </ModalShell>
  )
}
