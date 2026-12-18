import React from 'react'
import { Check, X } from 'lucide-react'
import type { PendingClaim } from '../../types/claims'
import { Button } from '@/components/ui/Button'
import { InlineConfirm } from './InlineConfirm'

export const claimantName = (name: string | null) => name || 'Unnamed account'

interface ClaimRequestCardProps {
  request: PendingClaim
  /** This card's action is running. */
  busy: boolean
  /** Any claim action is running. */
  disabled: boolean
  onApprove: () => void
  onReject: () => void
  /** The card root (focusable with tabIndex -1), so the panel can hold and move focus. */
  nodeRef: (el: HTMLElement | null) => void
}

/** One pending request: who, their email and message, Approve, and Reject behind an inline "are you sure". */
export const ClaimRequestCard: React.FC<ClaimRequestCardProps> = ({ request: r, busy, disabled, onApprove, onReject, nodeRef }) => {
  const who = claimantName(r.requesterName)
  // The space sits outside the sr-only span: name computation drops whitespace that starts a span.
  const context = (
    <>
      {' '}
      <span className="sr-only">
        {who} for {r.playerName}
      </span>
    </>
  )
  return (
    <div ref={nodeRef} tabIndex={-1} aria-busy={busy || undefined} className="rounded-xl border border-line bg-raised p-3 outline-none focus-visible:outline-2 focus-visible:outline-ink">
      <p className="text-sm text-ink [overflow-wrap:anywhere]">
        <strong>{who}</strong> wants to claim <strong>{r.playerName}</strong>
      </p>
      {r.requesterEmail ? (
        <p className="mt-1 text-sm text-ink-soft [overflow-wrap:anywhere]">
          Email:{' '}
          <a href={`mailto:${r.requesterEmail}`} className="underline underline-offset-2 hover:text-ink">
            {r.requesterEmail}
          </a>
        </p>
      ) : (
        <p className="mt-1 text-xs text-muted">Email not available.</p>
      )}
      {r.message && <p className="mt-1 text-sm text-ink-soft [overflow-wrap:anywhere]">"{r.message}"</p>}
      <p className="mt-1 text-xs text-muted">{new Date(r.createdAt).toLocaleDateString()}</p>
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <Button variant="primary" disabled={disabled} busy={busy} onClick={onApprove}>
          {!busy && <Check className="h-4 w-4" aria-hidden="true" />}
          Approve{context}
        </Button>
        <InlineConfirm
          disabled={disabled}
          trigger={
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              Reject{context}
            </>
          }
          question={`Reject ${who}'s request for ${r.playerName}? They can't ask again for 7 days.`}
          confirmLabel={<>Reject request{context}</>}
          cancelLabel="Keep request"
          onConfirm={onReject}
        />
      </div>
    </div>
  )
}
