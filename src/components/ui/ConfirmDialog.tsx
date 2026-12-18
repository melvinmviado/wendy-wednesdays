import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ModalShell } from '@/components/admin/ModalShell'
import { Button } from './Button'

export const CONFIRM_FAILED = "That didn't work. Try again."

export interface ConfirmDialogProps {
  open: boolean
  title: string
  body?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** danger only for destructive actions (delete, remove, archive, unlink, reject, unpublish, replace). */
  tone?: 'danger' | 'primary'
  /**
   * May be async. The dialog shows a busy confirm button meanwhile. Returning false, or throwing,
   * keeps it open with the error shown inline. On success the caller closes it (sets open to false).
   */
  onConfirm: () => unknown
  /** Cancel, Escape, the Close button or the backdrop. Ignored while busy. */
  onCancel: () => void
  /** Where focus goes on close if the element that opened the dialog is gone (e.g. its row was archived). */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/** A themed, accessible replacement for window.confirm, built on ModalShell. */
export function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'primary', onConfirm, onCancel, returnFocusRef }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!open) setError(null)
  }, [open])

  if (!open) return null

  const cancel = () => {
    if (!busy) onCancel()
  }
  const confirm = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const result = await onConfirm()
      if (result === false && mounted.current) setError(CONFIRM_FAILED)
    } catch (e: unknown) {
      if (mounted.current) setError(e instanceof Error && e.message ? e.message : CONFIRM_FAILED)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  return (
    <ModalShell title={title} onClose={cancel} returnFocusRef={returnFocusRef}>
      {body && <div className="mt-3 text-sm text-ink-soft">{body}</div>}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-brand-hover wrap-break-word">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={cancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant={tone} onClick={() => void confirm()} busy={busy}>
          {confirmLabel}
        </Button>
      </div>
    </ModalShell>
  )
}
