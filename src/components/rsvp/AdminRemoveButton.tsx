import React, { useEffect, useRef, useState } from 'react'
import { UserMinus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

interface AdminRemoveButtonProps {
  /** A stable key for the element id: the player id, or the RSVP id for a guest. */
  rowId: string
  name: string
  /** Any admin change is in flight. */
  disabled: boolean
  onConfirm: () => void
  /** The button's accessible name. Default: "Remove <name> from the list". */
  label?: string
  /** The question asked in place. Default: "Take <name> off the list?". */
  question?: string
}

/**
 * Admin-only trailing control for a row in a list: a remove button that asks first, in place
 * (no second dialog on top of the sheet). Cancelling, or Escape, puts focus back on the button.
 */
export const AdminRemoveButton: React.FC<AdminRemoveButtonProps> = ({ rowId, name, disabled, onConfirm, label, question }) => {
  const [confirming, setConfirming] = useState(false)
  const openRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (confirming) cancelRef.current?.focus() // default to the safe choice
    else if (restoreFocus.current) {
      restoreFocus.current = false
      openRef.current?.focus()
    }
  }, [confirming])

  const cancel = () => {
    restoreFocus.current = true
    setConfirming(false)
  }

  if (!confirming) {
    return (
      <IconButton
        ref={openRef}
        id={`rsvp-remove-${rowId}`}
        label={label ?? `Remove ${name} from the list`}
        icon={UserMinus}
        disabled={disabled}
        onClick={() => setConfirming(true)}
      />
    )
  }

  return (
    <div
      role="group"
      aria-label={`Confirm removing ${name}`}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.preventDefault()
        e.stopPropagation() // closes this question, not the whole sheet
        cancel()
      }}
      className="flex basis-full flex-wrap items-center gap-2 pb-2"
    >
      <span className="mr-auto min-w-0 text-sm text-ink-soft">{question ?? `Take ${name} off the list?`}</span>
      <Button ref={cancelRef} onClick={cancel} disabled={disabled}>Cancel</Button>
      <Button variant="danger" onClick={onConfirm} disabled={disabled}>Remove</Button>
    </div>
  )
}
