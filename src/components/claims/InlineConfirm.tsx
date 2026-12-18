import React, { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'

interface InlineConfirmProps {
  /** The first button's content (e.g. "Reject" plus sr-only context). */
  trigger: ReactNode
  /** Shown while asking, above the two buttons. */
  question?: ReactNode
  confirmLabel: ReactNode
  cancelLabel: ReactNode
  disabled?: boolean
  onConfirm: () => void
}

/**
 * A two-step destructive button that asks in place. Asking moves focus to the confirm button;
 * the cancel button puts it back on the first button, so keyboard and screen-reader focus never drops to the page.
 */
export const InlineConfirm: React.FC<InlineConfirmProps> = ({ trigger, question, confirmLabel, cancelLabel, disabled, onConfirm }) => {
  const [asking, setAsking] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const focusNext = useRef<'confirm' | 'trigger' | null>(null)

  useEffect(() => {
    const target = focusNext.current
    focusNext.current = null
    if (target === 'confirm') confirmRef.current?.focus()
    if (target === 'trigger') triggerRef.current?.focus()
  }, [asking])

  if (!asking) {
    return (
      <Button
        ref={triggerRef}
        disabled={disabled}
        onClick={() => {
          focusNext.current = 'confirm'
          setAsking(true)
        }}
      >
        {trigger}
      </Button>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {question && <p className="text-sm text-ink-soft">{question}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          ref={confirmRef}
          variant="danger"
          disabled={disabled}
          onClick={() => {
            setAsking(false)
            onConfirm()
          }}
        >
          {confirmLabel}
        </Button>
        <Button
          onClick={() => {
            focusNext.current = 'trigger'
            setAsking(false)
          }}
        >
          {cancelLabel}
        </Button>
      </div>
    </div>
  )
}
