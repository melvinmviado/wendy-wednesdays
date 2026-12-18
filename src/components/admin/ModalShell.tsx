import React, { useId, useRef, type RefObject } from 'react'
import { X } from 'lucide-react'
import { useBackdropClose } from '@/hooks/useBackdropClose'
import { useDialogBehavior } from '@/hooks/useDialogBehavior'
import { buttonBase, buttonClass } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

interface ModalShellProps {
  title: string
  onClose: () => void
  children: React.ReactNode
  /** false for dialogs that hold typed input or a drag: only Escape, Close and their own buttons close them. */
  closeOnBackdrop?: boolean
  /** Focus target on close when the element focused on open has gone (e.g. a menu item). */
  returnFocusRef?: RefObject<HTMLElement | null>
  /** Focused on open instead of the panel (e.g. the primary action). */
  initialFocusRef?: RefObject<HTMLElement | null>
}

/**
 * Overlay + dialog panel with Escape, focus trap, scroll lock and focus restore (via useDialogBehavior).
 * The title labels the dialog. A backdrop click closes it only when the press started and ended there.
 */
export const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, children, closeOnBackdrop = true, returnFocusRef, initialFocusRef }) => {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useDialogBehavior(true, panelRef, onClose, { returnFocusRef, initialFocusRef })
  const backdrop = useBackdropClose(onClose, closeOnBackdrop)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ground/90" {...backdrop}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-surface p-6 outline-none"
      >
        <IconButton label="Close" icon={X} onClick={onClose} className="absolute right-2.5 top-2.5" />
        <h2 id={titleId} className="pr-10 text-lg font-bold text-ink">
          {title}
        </h2>
        {children}
      </div>
    </div>
  )
}

// Older call sites compose these strings. New code should import Button / buttonClass from @/components/ui/Button.
/** Shape only (44 px): pair it with colours, or better, use one of the variants below. */
export const modalBtn = `${buttonBase} min-h-11 px-4 text-sm`
export const modalBtnPrimary = buttonClass({ variant: 'primary' })
export const modalBtnQuiet = buttonClass({ variant: 'secondary' })
/** Destructive actions only (delete, remove, archive, unlink, reject, unpublish, replace). */
export const modalBtnDanger = buttonClass({ variant: 'danger' })
