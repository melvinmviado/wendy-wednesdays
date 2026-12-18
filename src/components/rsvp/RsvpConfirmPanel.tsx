import React, { useEffect, useId, useRef } from 'react'
import { CalendarCheck, ListOrdered } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { RsvpError, RsvpIdentity } from '../../types/rsvp'
import { formatSessionDate } from '../../utils/rsvpSchedule'

interface RsvpConfirmPanelProps {
  identity: RsvpIdentity
  sessionDate: string | null
  /** Set when the run is full: the question is about the waitlist, never a spot. */
  waitlist?: { capacity: number; joinNumber: number } | null
  /** The write is in flight: both buttons are off, so a double tap cannot send it twice. */
  busy: boolean
  error: RsvpError | null
  onConfirm: () => void
  onCancel: () => void
  /** The server said the typed guest name is really this player: confirm as them instead. */
  onUseSuggestion: (identity: RsvpIdentity) => void
  /** "Not Jordan? Change name": back to the name picker (on a shared phone). */
  onChangeName?: () => void
}

/**
 * "Add Jordan to the Wed, Nov 25 run?" shown inside the Who's Playing sheet, so it shares the sheet's
 * focus trap, scroll lock and focus restore. A group, not a nested dialog. Cancel gets the focus, so a
 * stray Enter never confirms.
 */
export const RsvpConfirmPanel: React.FC<RsvpConfirmPanelProps> = ({ identity, sessionDate, waitlist, busy, error, onConfirm, onCancel, onUseSuggestion, onChangeName }) => {
  const titleId = useId()
  const bodyId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const name = identity.name.trim()
  const run = sessionDate ? formatSessionDate(sessionDate) : 'next'
  const Icon = waitlist ? ListOrdered : CalendarCheck

  useEffect(() => {
    // The sheet's own focus effect runs after this one on first open, so wait a tick to win.
    queueMicrotask(() => cancelRef.current?.focus())
  }, [])

  return (
    <section role="group" aria-labelledby={titleId} aria-describedby={bodyId} className="flex flex-col gap-4 border-b border-line p-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-6 w-6 shrink-0 text-brand-hover" aria-hidden="true" />
        <div className="min-w-0">
          <h3 id={titleId} className="text-lg font-black text-ink">{waitlist ? 'Join the waitlist?' : 'Confirm your RSVP'}</h3>
          <div id={bodyId} className="mt-1 text-base text-ink-soft [overflow-wrap:anywhere]">
            {waitlist ? (
              <>
                <p>
                  The run is full ({waitlist.capacity}/{waitlist.capacity}). Add <strong className="font-bold text-ink">{name}</strong> as #{waitlist.joinNumber} on the waitlist?
                </p>
                <p className="mt-1 text-sm">If someone cancels, you move up automatically. Check back before Wednesday.</p>
              </>
            ) : (
              <p>
                Add <strong className="font-bold text-ink">{name}</strong> to the {run} run?
              </p>
            )}
          </div>
          {onChangeName && (
            <button type="button" onClick={onChangeName} disabled={busy} className="mt-1 min-h-11 cursor-pointer text-sm font-semibold text-ink underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
              Not {name}? Change name
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm text-brand-hover [overflow-wrap:anywhere]">
          <p>{error.message}</p>
          {error.suggestion && (
            <Button
              disabled={busy}
              onClick={() => error.suggestion && onUseSuggestion({ kind: 'player', playerId: error.suggestion.playerId, name: error.suggestion.name })}
            >
              Yes, I'm {error.suggestion.name}
            </Button>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <Button ref={cancelRef} onClick={onCancel} disabled={busy} className="flex-1 font-bold">
          Cancel
        </Button>
        <Button variant="primary" onClick={onConfirm} busy={busy} className="flex-1 font-bold">
          {waitlist ? 'Join waitlist' : 'Confirm RSVP'}
        </Button>
      </div>
    </section>
  )
}
