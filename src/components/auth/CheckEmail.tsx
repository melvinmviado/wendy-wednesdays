import React, { useEffect, useRef, useState } from 'react'
import { MailCheck, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { authBtnQuiet } from './authStyles'

/** Seconds before "Resend link" works again: Supabase rate-limits link emails per address. */
export const RESEND_SECONDS = 60

interface CheckEmailProps {
  email: string
  kind: 'magic' | 'confirm'
  onBack: () => void
  /** Magic links only: sends the same link again. Resolves true once it was sent. */
  onResend?: () => Promise<boolean>
  busy?: boolean
}

/** Confirmation state after a magic link or a confirm-your-email sign-up. Its heading takes focus. */
export const CheckEmail: React.FC<CheckEmailProps> = ({ email, kind, onBack, onResend, busy = false }) => {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [wait, setWait] = useState(RESEND_SECONDS)
  const [resent, setResent] = useState(false)

  // The submit button that had focus is gone: put focus on the heading, so it is read out.
  useEffect(() => {
    const t = setTimeout(() => headingRef.current?.focus(), 0)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const resend = async () => {
    if (!onResend || wait > 0 || busy) return
    if (await onResend()) {
      setResent(true)
      setWait(RESEND_SECONDS)
    }
  }

  return (
    // Only the message is a live region: the resend countdown ticking every second must not be read out.
    <div className="flex flex-col items-center gap-3 text-center py-2">
      <div className="w-12 h-12 rounded-2xl bg-brand-soft border border-brand flex items-center justify-center text-brand-hover">
        <MailCheck className="w-6 h-6" aria-hidden="true" />
      </div>
      <div role="status" className="flex flex-col items-center gap-3">
      <h3 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-ink outline-none">
        Check your email
      </h3>
      <p className="text-sm text-ink-soft leading-relaxed">
        {kind === 'magic' ? (resent ? 'We sent a new sign-in link to ' : 'We sent a sign-in link to ') : 'We sent a confirmation link to '}
        <span className="font-semibold text-ink break-all">{email}</span>. Open it on this device to finish.
      </p>
      </div>
      <p className="text-sm text-muted">{onResend ? 'Nothing there? Check spam, or send it again.' : 'Nothing there? Check spam, or try again in a minute.'}</p>
      {onResend && (
        <Button block onClick={() => void resend()} disabled={wait > 0} busy={busy} className="mt-2">
          {!busy && <RotateCw className="h-4 w-4" aria-hidden="true" />}
          {wait > 0 ? `Resend link in ${wait}s` : busy ? 'Sending…' : 'Resend link'}
        </Button>
      )}
      <button type="button" onClick={onBack} disabled={busy} className={onResend ? authBtnQuiet : `${authBtnQuiet} mt-2`}>
        Use a different email
      </button>
    </div>
  )
}
