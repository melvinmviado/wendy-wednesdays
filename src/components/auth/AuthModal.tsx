import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '../../context/AuthContext'
import { useAuthSubmit, type AuthSubmit } from '../../hooks/useAuthSubmit'
import { clearClaimIntent, peekClaimIntent } from '../../utils/claimIntent'
import { ModalShell } from '../admin/ModalShell'
import { CheckEmail } from './CheckEmail'
import { DemoModeNotice } from './DemoModeNotice'
import { GoogleButton } from './GoogleButton'
import { MagicLinkForm } from './MagicLinkForm'
import { PasswordForm } from './PasswordForm'
import { authLink } from './authStyles'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
}

type Tab = 'signin' | 'signup'
type Method = 'password' | 'magic'

// Hide the button with VITE_GOOGLE_AUTH_ENABLED=false. Left on, a switched-off provider fails with a friendly message.
const googleEnabled = import.meta.env.VITE_GOOGLE_AUTH_ENABLED !== 'false'

const TABS = [
  { value: 'signin', label: 'Sign in' },
  { value: 'signup', label: 'Create account' },
] as const

function subtitle(tab: Tab): string {
  const claim = peekClaimIntent()
  if (claim) return `Sign in to claim ${claim.playerName} on the leaderboard.`
  if (tab === 'signin') return 'Welcome back to Wendy Wednesdays.'
  return googleEnabled ? 'Join with your email or Google. It only takes a moment.' : 'Join with your email. It only takes a moment.'
}

const AuthDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { returnError, dismissReturnError, isSignedIn, sendMagicLink } = useAuth()
  const raw = useAuthSubmit()
  const startedSignedIn = useRef(isSignedIn)
  const [tab, setTab] = useState<Tab>('signin')
  // Back from an expired link: offer a new link first, not a password they may not have.
  const [method, setMethod] = useState<Method>(returnError?.code === 'link-expired' ? 'magic' : 'password')
  // One email for both forms, kept across tab and method switches and "Use a different email".
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState<{ email: string; kind: 'magic' | 'confirm' } | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  // A new attempt replaces the error from the link the user came back with.
  const submit: AuthSubmit = useMemo(
    () => ({
      ...raw,
      run: (call, action) => {
        if (returnError) dismissReturnError()
        return raw.run(call, action)
      },
    }),
    [raw, returnError, dismissReturnError],
  )

  // Whatever method signed the user in (password, sign-up with a session, Google in demo), close once it did.
  useEffect(() => {
    if (isSignedIn && !startedSignedIn.current) onClose()
  }, [isSignedIn, onClose])

  // Focus the first field when the form changes. Deferred so it lands after the dialog's own initial focus.
  // CheckEmail focuses its own heading.
  useEffect(() => {
    if (sent) return
    const t = setTimeout(() => bodyRef.current?.querySelector<HTMLElement>('input')?.focus(), 0)
    return () => clearTimeout(t)
  }, [tab, method, sent])

  const reset = () => {
    raw.clearError()
    if (returnError) dismissReturnError()
  }
  const switchTab = (next: Tab) => {
    if (raw.busy) return
    setTab(next)
    setMethod('password')
    setSent(null)
    reset()
  }
  const switchMethod = (next: Method) => {
    reset()
    setMethod(next)
  }
  const resend = async () => {
    if (!sent) return false
    const res = await submit.run(() => sendMagicLink(sent.email), 'magic')
    return !!res && !res.error
  }

  const error = raw.error ?? returnError

  // Closed with no sign-in under way: forget "claim X" so the next sign-in (maybe someone else's)
  // doesn't resume it. Kept after an email was sent, since its link may open in this tab.
  const dismiss = () => {
    if (!isSignedIn && !sent) clearClaimIntent()
    onClose()
  }

  return (
    <ModalShell title={tab === 'signin' ? 'Sign in' : 'Create your account'} onClose={dismiss} closeOnBackdrop={false}>
      <p className="mt-1 text-sm text-ink-soft">{subtitle(tab)}</p>

      <DemoModeNotice />

      <Tabs label="Account" items={TABS} value={tab} onChange={switchTab} className="mt-5" listClassName="flex rounded-xl border border-line bg-ground p-1">
        {error && (
          <p role="alert" className="mt-4 pl-4 border-l-2 border-brand text-sm text-ink flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-brand-hover" aria-hidden="true" />
            <span>{error.message}</span>
          </p>
        )}

        <div ref={bodyRef} className="mt-5 space-y-4">
          {sent ? (
            <CheckEmail
              {...sent}
              busy={raw.busy}
              onResend={sent.kind === 'magic' ? resend : undefined}
              onBack={() => {
                raw.clearError()
                setSent(null)
              }}
            />
          ) : (
            <>
              {googleEnabled && (
                <>
                  <GoogleButton submit={submit} />
                  <div className="flex items-center gap-3 text-xs text-muted" aria-hidden="true">
                    <span className="h-px flex-1 bg-line" />
                    <span>or</span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                </>
              )}

              {method === 'password' ? (
                <PasswordForm
                  key={tab}
                  mode={tab}
                  submit={submit}
                  email={email}
                  onEmailChange={setEmail}
                  onSignedIn={onClose}
                  onNeedsConfirmation={(to) => setSent({ email: to, kind: 'confirm' })}
                />
              ) : (
                <MagicLinkForm key={tab} mode={tab} submit={submit} email={email} onEmailChange={setEmail} onSent={(to) => setSent({ email: to, kind: 'magic' })} />
              )}

              <div className="text-center">
                <button type="button" disabled={raw.busy} onClick={() => switchMethod(method === 'password' ? 'magic' : 'password')} className={`${authLink} min-h-11`}>
                  {method === 'password' ? 'Email me a link instead' : 'Use a password instead'}
                </button>
              </div>
            </>
          )}
        </div>
      </Tabs>
    </ModalShell>
  )
}

/** Sign in / create account, with password, email link and Google. Admins use the same form. */
export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { returnError, dismissReturnError } = useAuth()
  if (!isOpen) return null
  return (
    <AuthDialog
      onClose={() => {
        if (returnError) dismissReturnError()
        onClose()
      }}
    />
  )
}
