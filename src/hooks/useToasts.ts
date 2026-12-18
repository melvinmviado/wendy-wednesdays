import { useCallback, useRef, useState } from 'react'

export interface ToastAction {
  label: string
  /**
   * Runs when the action is pressed; the toast then closes. Return false to say it was too late
   * (e.g. `undo` from useRsvp's cancelWithUndo after the send): the toast says so instead of closing silently.
   */
  onClick: () => unknown
  /**
   * Epoch ms after which the action is no longer honest (the server has been told). The toast removes
   * itself then, even while hovered or focused. Defaults to push time + durationMs, the undo window of
   * a delayed send (RSVP cancel, team withdraw), so pausing never shows an Undo that would do nothing.
   * null = no hard deadline: for an Undo that is just another call (archive, a court-editor or entry
   * edit), so hovering or focusing the toast keeps it as long as needed.
   */
  expiresAt?: number | null
}

export interface Toast {
  id: number
  kind: 'success' | 'error'
  message: string
  action?: ToastAction
  /** Visible time while not hovered or focused; null = stays until dismissed (errors). */
  durationMs: number | null
}

export interface ToastOptions {
  action?: ToastAction
  /** How long it stays while not hovered or focused. Defaults to 3.5 s. Errors ignore it: they stay until dismissed. */
  durationMs?: number
}

export interface ToastApi {
  toasts: Toast[]
  push: (kind: Toast['kind'], message: string, options?: ToastOptions) => number
  dismiss: (id: number) => void
}

export const TOAST_MS = 3500
/** Error toasts stay until dismissed; past this many the oldest goes, so they can't cover the page. */
export const MAX_ERROR_TOASTS = 3

/**
 * Minimal toast state. The timers live in <Toasts>, which pauses them while a toast is hovered or
 * focused; errors stay until dismissed.
 */
export function useToasts(): ToastApi {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback((kind: Toast['kind'], message: string, options: ToastOptions = {}) => {
    const id = ++nextId.current
    const durationMs = kind === 'error' ? null : (options.durationMs ?? TOAST_MS)
    const asked = options.action?.expiresAt
    const action = options.action && {
      ...options.action,
      // An error toast stays until dismissed, so its action only expires when the caller says so.
      expiresAt:
        asked === null
          ? undefined
          : (asked ??
            (kind === 'error' && options.durationMs === undefined ? undefined : Date.now() + (options.durationMs ?? TOAST_MS))),
    }
    setToasts((list) => {
      const next = [...list, { id, kind, message, action, durationMs }]
      const errors = next.filter((t) => t.kind === 'error')
      if (errors.length <= MAX_ERROR_TOASTS) return next
      const drop = new Set(errors.slice(0, errors.length - MAX_ERROR_TOASTS).map((t) => t.id))
      return next.filter((t) => !drop.has(t.id))
    })
    return id
  }, [])

  return { toasts, push, dismiss }
}
