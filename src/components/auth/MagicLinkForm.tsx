import React, { useRef, useState } from 'react'
import { Loader2, Mail, Send } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import type { AuthSubmit } from '../../hooks/useAuthSubmit'
import { validateEmail } from '../../utils/authValidation'
import { AuthField } from './AuthField'
import { authBtnBrand } from './authStyles'

interface MagicLinkFormProps {
  mode: 'signin' | 'signup'
  submit: AuthSubmit
  /** Shared with the password form, so switching methods or tabs keeps it. */
  email: string
  onEmailChange: (email: string) => void
  onSent: (email: string) => void
}

/** "Email me a link": works for both sign-in and sign-up, since the link creates the account if needed. */
export const MagicLinkForm: React.FC<MagicLinkFormProps> = ({ mode, submit, email, onEmailChange, onSent }) => {
  const { sendMagicLink } = useAuth()
  const [emailError, setEmailError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const sending = submit.running === 'magic'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submit.busy) return
    const problem = validateEmail(email)
    setEmailError(problem)
    if (problem) {
      formRef.current?.querySelector<HTMLElement>('input')?.focus()
      return
    }
    const res = await submit.run(() => sendMagicLink(email), 'magic')
    if (res && !res.error) onSent(email.trim())
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      <AuthField
        label="Email"
        icon={Mail}
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => {
          onEmailChange(e.target.value)
          if (emailError) setEmailError(null)
        }}
        error={emailError}
        readOnly={submit.busy}
        aria-disabled={submit.busy || undefined}
      />
      <button type="submit" disabled={submit.busy} className={authBtnBrand}>
        {sending ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
        <span>{sending ? 'Sending…' : mode === 'signin' ? 'Email me a sign-in link' : 'Email me a link to join'}</span>
      </button>
    </form>
  )
}
