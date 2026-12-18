import React, { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Clock, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, textareaClass } from '@/components/ui/Field'
import { useAuth } from '../../context/AuthContext'
import { claimErrorMessage, MAX_CLAIM_MESSAGE, submitClaim } from '../../data/claims'
import { useClaimStatus } from '../../hooks/useClaimStatus'
import { clearClaimIntent, peekClaimIntent } from '../../utils/claimIntent'

interface ClaimSectionProps {
  playerId: string
  playerName: string
}

const Box: React.FC<{ children: React.ReactNode; role?: string }> = ({ children, role }) => (
  <div role={role} className="mt-5 rounded-xl border border-line bg-raised p-3 text-sm text-ink-soft">
    {children}
  </div>
)

const WRONG_PLAYER = 'Picked the wrong player? Ask an admin in the group chat to decline it.'

/**
 * "Is this you?" box at the bottom of a player's stats dialog. Renders nothing when there is
 * nothing to offer, and nothing while it checks (the box only adds to the sheet). If the visitor
 * tapped "claim" on this player before signing in (claimIntent), the form opens by itself.
 */
export const ClaimSection: React.FC<ClaimSectionProps> = ({ playerId, playerName }) => {
  const { user, isSignedIn, isConfigured } = useAuth()
  const eligible = isConfigured && isSignedIn && !!user && !user.is_anonymous
  const { state, reload } = useClaimStatus(playerId, eligible && user ? user.id : null)
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [justSent, setJustSent] = useState(false)
  const openerRef = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  const available = state.phase === 'ready' && (state.view.kind === 'available' || state.view.kind === 'declined-here')
  // Resume the claim the visitor started before signing in.
  useEffect(() => {
    if (!available || peekClaimIntent()?.playerId !== playerId) return
    clearClaimIntent()
    setOpen(true)
  }, [available, playerId])

  useEffect(() => {
    if (open || !restoreFocus.current) return
    restoreFocus.current = false
    openerRef.current?.focus()
  }, [open])

  if (!eligible || state.phase === 'loading') return null
  if (state.phase === 'error') {
    return (
      <Box role="alert">
        <p className="[overflow-wrap:anywhere]">{state.message}</p>
        <Button size="md" className="mt-2" onClick={reload}>
          Try again
        </Button>
      </Box>
    )
  }

  const { view } = state
  if (view.kind === 'hidden') return null
  if (view.kind === 'mine') {
    return (
      <Box>
        <p className="flex items-center gap-2 font-semibold text-ink">
          <BadgeCheck className="w-4 h-4 text-ok" aria-hidden="true" /> This is you
        </p>
      </Box>
    )
  }
  if (view.kind === 'pending-here' || view.kind === 'pending-elsewhere') {
    return (
      <Box role={justSent ? 'status' : undefined}>
        <p className="flex items-start gap-2">
          <Clock className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {view.kind === 'pending-here'
              ? justSent
                ? 'Request sent. An admin will review it.'
                : 'Your request to claim this player is waiting for an admin.'
              : `You already have a request waiting for ${view.playerName}. An admin needs to review it first.`}{' '}
            {WRONG_PLAYER}
          </span>
        </p>
      </Box>
    )
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    setFormError(null)
    try {
      await submitClaim(playerId, user.id, message)
      setOpen(false)
      setMessage('')
      setJustSent(true)
      reload()
    } catch (err) {
      setFormError(claimErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box>
      {view.kind === 'declined-here' && <p className="mb-2">An admin declined your last request for this player.</p>}
      {!open ? (
        <Button ref={openerRef} block onClick={() => setOpen(true)}>
          <UserCheck className="w-4 h-4" aria-hidden="true" />
          {view.kind === 'declined-here' ? 'Request again' : 'This is me'}
        </Button>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-2" noValidate>
          <p className="font-semibold text-ink">Claim {playerName}</p>
          <p>An admin will check this and link {playerName} to your account.</p>
          <Field
            label={<>Message for the admin <span className="font-normal text-muted">(optional)</span></>}
            hint={`${message.length}/${MAX_CLAIM_MESSAGE}`}
          >
            <textarea
              value={message}
              maxLength={MAX_CLAIM_MESSAGE}
              rows={3}
              readOnly={busy}
              autoFocus
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. I play on Wednesdays, court 2"
              className={textareaClass}
            />
          </Field>
          {formError && (
            <p role="alert" className="text-brand-hover [overflow-wrap:anywhere]">
              {formError}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" variant="primary" busy={busy} className="flex-1">
              Send request
            </Button>
            <Button
              disabled={busy}
              className="flex-1"
              onClick={() => {
                restoreFocus.current = true
                setOpen(false)
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Box>
  )
}
