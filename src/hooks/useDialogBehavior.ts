import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export interface DialogBehaviorOptions {
  /**
   * Where focus goes on close when the element that had focus on open is gone (or was <body>), e.g.
   * the menu button whose menu item opened the dialog and unmounted in the same render.
   */
  returnFocusRef?: RefObject<HTMLElement | null>
  /** Focused on open instead of the panel, e.g. the dialog's primary action. */
  initialFocusRef?: RefObject<HTMLElement | null>
}

const usable = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el.isConnected && el !== document.body

/**
 * Shared modal behaviour: Escape closes, Tab is trapped inside `panelRef`, background scroll
 * is locked, and focus returns to the previously focused element on close (or to
 * `returnFocusRef` when that element no longer exists).
 */
export function useDialogBehavior(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  { returnFocusRef, initialFocusRef }: DialogBehaviorOptions = {},
) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const returnRef = useRef(returnFocusRef)
  returnRef.current = returnFocusRef
  const initialRef = useRef(initialFocusRef)
  initialRef.current = initialFocusRef

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    const previouslyFocused = document.activeElement

    // Lock background scroll without the page shifting when the scrollbar disappears
    const { overflow, paddingRight } = document.body.style
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = 'hidden'
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`

    const initial = initialRef.current?.current
    if (initial) initial.focus()
    else panel?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab' || !panel) return
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      } else if (!panel.contains(active)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      document.body.style.paddingRight = paddingRight
      if (usable(previouslyFocused)) previouslyFocused.focus()
      else returnRef.current?.current?.focus()
    }
  }, [open, panelRef])
}
