import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ConfirmDialog } from './ConfirmDialog'

export interface ConfirmOptions {
  title: string
  body?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  /**
   * Optional async work done while the dialog shows a busy button. Returning false or throwing keeps
   * the dialog open with the error inline; `confirm` resolves true only after it succeeds.
   */
  action?: () => unknown
}

interface Pending {
  options: ConfirmOptions
  resolve: (ok: boolean) => void
}

/**
 * Promise-based confirm, to replace window.confirm with minimal call-site changes:
 *   const { confirm, dialog } = useConfirm()
 *   if (!(await confirm({ title: 'Reset courts?', tone: 'danger', confirmLabel: 'Reset' }))) return
 *   ...and render {dialog} somewhere in the component.
 */
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  pendingRef.current = pending

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        pendingRef.current?.resolve(false) // a second question replaces the first
        setPending({ options, resolve })
      }),
    [],
  )

  // Unmounting with a question open answers "no", so no caller waits forever.
  useEffect(() => () => pendingRef.current?.resolve(false), [])

  const settle = (ok: boolean) => {
    pending?.resolve(ok)
    setPending(null)
  }

  const dialog = pending ? (
    <ConfirmDialog
      open
      title={pending.options.title}
      body={pending.options.body}
      confirmLabel={pending.options.confirmLabel}
      cancelLabel={pending.options.cancelLabel}
      tone={pending.options.tone}
      onConfirm={async () => {
        if (pending.options.action && (await pending.options.action()) === false) return false
        settle(true)
      }}
      onCancel={() => settle(false)}
    />
  ) : null

  return { confirm, dialog }
}
