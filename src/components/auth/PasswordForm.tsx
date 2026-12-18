import React, { useRef, useState } from 'react'
import { Loader2, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import type { AuthSubmit } from '../../hooks/useAuthSubmit'
import { MIN_PASSWORD_LENGTH, validateEmail, validatePassword } from '../../utils/authValidation'
import { AuthField } from './AuthField'
import { PasswordField } from './PasswordField'
import { authBtnBrand } from './authStyles'

interface PasswordFormProps {
  mode: 'signin' | 'signup'
  submit: AuthSubmit
  /** The email is shared with the link form, so switching methods or tabs keeps it. */
  email: string
  onEmailChange: (email: string) => void
  onSignedIn: () => void
  onNeedsConfirmation: (email: string) => void
}

type Errors = { email?: string; password?: string }

export const PasswordForm: React.FC<PasswordFormProps> = ({ mode, submit, email, onEmailChange, onSignedIn, onNeedsConfirmation }) => {
  const { signInWithPassword, signUpWithPassword } = useAuth()
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)
  // Inputs stay focusable while busy (read-only, not disabled), so Enter doesn't drop focus to the page.
  const busy = submit.busy

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const next = {
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password, mode) ?? undefined,
    }
    setErrors(next)
    if (next.email || next.password) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }

    if (mode === 'signin') {
      const res = await submit.run(() => signInWithPassword(email, password), 'password')
      if (res && !res.error) onSignedIn()
      return
    }
    const res = await submit.run(() => signUpWithPassword(email, password), 'password')
    if (!res || res.error) return
    // Confirmation off: a session already exists. Confirmation on: wait for the emailed link.
    if (res.needsEmailConfirmation) onNeedsConfirmation(email.trim())
    else onSignedIn()
  }

  // A field's error goes as soon as the user starts fixing it.
  const clear = (field: keyof Errors) => errors[field] && setErrors((prev) => ({ ...prev, [field]: undefined }))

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
          clear('email')
        }}
        error={errors.email}
        readOnly={busy}
        aria-disabled={busy || undefined}
      />
      <PasswordField
        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value)
          clear('password')
        }}
        error={errors.password}
        hint={mode === 'signup' ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
        readOnly={busy}
        aria-disabled={busy || undefined}
      />
      <button type="submit" disabled={busy} className={authBtnBrand}>
        {submit.running === 'password' && <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />}
        <span>{mode === 'signin' ? (submit.running === 'password' ? 'Signing in…' : 'Sign in') : submit.running === 'password' ? 'Creating account…' : 'Create account'}</span>
      </button>
    </form>
  )
}
