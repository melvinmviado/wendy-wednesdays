import { useCallback, useState } from 'react'
import type { AppAuthError, AuthResult } from '../types/auth'
import { toAuthError } from '../utils/authErrors'

/** Which sign-in action is running, so only its own button spins (every button still disables). */
export type AuthAction = 'google' | 'password' | 'magic'

export interface AuthSubmit {
  busy: boolean
  /** The action in flight, or null. */
  running: AuthAction | null
  error: AppAuthError | null
  clearError: () => void
  /** Runs one auth action: tracks busy, captures its error, and returns the result (null if it threw). */
  run: <T extends AuthResult>(call: () => Promise<T>, action?: AuthAction) => Promise<T | null>
}

/** Shared busy/error state for the sign-in dialog, so every method disables together. */
export function useAuthSubmit(): AuthSubmit {
  const [running, setRunning] = useState<AuthAction | null>(null)
  const [error, setError] = useState<AppAuthError | null>(null)

  const run = useCallback(async <T extends AuthResult>(call: () => Promise<T>, action: AuthAction = 'password'): Promise<T | null> => {
    setRunning(action)
    setError(null)
    try {
      const result = await call()
      if (result.error) setError(result.error)
      return result
    } catch (e: unknown) {
      setError(toAuthError(e))
      return null
    } finally {
      setRunning(null)
    }
  }, [])

  const clearError = useCallback(() => setError(null), [])
  return { busy: running !== null, running, error, clearError, run }
}
