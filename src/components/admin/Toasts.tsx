import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, X } from 'lucide-react'
import { TOAST_MS, type Toast } from '@/hooks/useToasts'
import { IconButton } from '@/components/ui/IconButton'

export type ToastPlacement = 'dock' | 'bottom' | 'top'

interface ToastsProps {
  toasts: Toast[]
  onDismiss: (id: number) => void
  /** dock (default): clears the fixed RSVP bar on the home page. bottom: pages with no dock. top: below the admin header, clear of admin save and selection bars. */
  placement?: ToastPlacement
}

const offsets: Record<ToastPlacement, string> = {
  dock: 'bottom-[calc(var(--spacing-dock)+env(safe-area-inset-bottom)+0.75rem)]',
  bottom: 'bottom-[calc(env(safe-area-inset-bottom)+1rem)]',
  top: 'top-[calc(var(--spacing-admin-header)+0.5rem)]',
}

const TOO_LATE = 'Too late to undo: that was already sent.'
const MIN_RESUME_MS = 1500 // after the pointer or focus leaves, a nearly-expired toast still gets a moment

/**
 * Two always-mounted live regions (polite for successes, assertive for errors) with no roles inside
 * them, so each toast is announced once. Timers pause while a toast is hovered or focused.
 */
export const Toasts: React.FC<ToastsProps> = ({ toasts, onDismiss, placement = 'dock' }) => {
  const list = (kind: Toast['kind']) =>
    toasts.filter((t) => t.kind === kind).map((t) => <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />)
  return (
    <div className={`pointer-events-none fixed ${offsets[placement]} right-4 left-4 z-[60] flex flex-col gap-2 sm:left-auto sm:w-96`}>
      <div aria-live="polite" className="flex flex-col gap-2">
        {list('success')}
      </div>
      <div aria-live="assertive" className="flex flex-col gap-2">
        {list('error')}
      </div>
    </div>
  )
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [tooLate, setTooLate] = useState(false)
  const itemRef = useRef<HTMLDivElement>(null)
  const returnRef = useRef<HTMLElement | null>(null) // where focus came from, for when this toast goes
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss
  const duration = tooLate ? TOAST_MS : toast.durationMs
  const remaining = useRef(duration)
  const phase = useRef(tooLate) // remaining belongs to this phase; "too late" starts a fresh timer
  const paused = hovered || focused
  const isError = toast.kind === 'error'

  // Auto-dismiss, paused while hovered or focused. Errors (null) stay until dismissed.
  useEffect(() => {
    if (duration === null || paused) return
    if (phase.current !== tooLate) {
      phase.current = tooLate
      remaining.current = duration
    }
    const ms = Math.max(remaining.current ?? duration, 0)
    const started = Date.now()
    const timer = setTimeout(() => dismissRef.current(toast.id), ms)
    return () => {
      clearTimeout(timer)
      remaining.current = Math.max(ms - (Date.now() - started), MIN_RESUME_MS)
    }
  }, [duration, paused, tooLate, toast.id])

  // The action's hard deadline: once it would no longer do anything, the toast goes, paused or not.
  const expiresAt = tooLate ? undefined : toast.action?.expiresAt
  useEffect(() => {
    if (expiresAt === undefined || expiresAt === null) return
    const timer = setTimeout(() => dismissRef.current(toast.id), Math.max(expiresAt - Date.now(), 0))
    return () => clearTimeout(timer)
  }, [expiresAt, toast.id])

  // Leaving while it holds focus (action pressed, dismissed, expired): hand focus back instead of dropping it on <body>.
  // A layout cleanup runs before React removes the node, so focus is still inside it here.
  useLayoutEffect(() => {
    const node = itemRef.current
    return () => {
      const back = returnRef.current
      if (node?.contains(document.activeElement) && back?.isConnected) back.focus()
    }
  }, [])

  // "Too late" removes the pressed button: keep keyboard focus in the toast (on Dismiss), not on <body>
  const refocus = useRef(false)
  useEffect(() => {
    if (!tooLate || !refocus.current) return
    refocus.current = false
    itemRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [tooLate])

  const runAction = () => {
    if (toast.action?.onClick() === false) {
      refocus.current = !!itemRef.current?.contains(document.activeElement)
      setTooLate(true)
      return
    }
    onDismiss(toast.id)
  }

  return (
    <div
      ref={itemRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(e) => {
        const from = e.relatedTarget
        if (!focused && from instanceof HTMLElement && !e.currentTarget.contains(from)) returnRef.current = from
        setFocused(true)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      className={`pointer-events-auto flex items-center gap-2 rounded-lg border bg-surface py-1 pl-3.5 pr-1 text-sm text-ink shadow-lg ${
        isError ? 'border-brand' : 'border-ok/50'
      }`}
    >
      {isError ? (
        <CircleAlert className="h-5 w-5 shrink-0 text-brand-hover" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" aria-hidden="true" />
      )}
      <p className="min-w-0 flex-1 py-2 pl-1 wrap-break-word">{tooLate ? TOO_LATE : toast.message}</p>
      {toast.action && !tooLate && (
        <button
          type="button"
          onClick={runAction}
          className="min-h-11 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-bold text-ink underline underline-offset-2 hover:text-brand-hover"
        >
          {toast.action.label}
        </button>
      )}
      <IconButton label="Dismiss notification" icon={X} onClick={() => onDismiss(toast.id)} />
    </div>
  )
}
