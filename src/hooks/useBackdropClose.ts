import { useRef, type MouseEvent } from 'react'

/**
 * Handlers for a dialog backdrop: a click closes only when the press both started and ended on the
 * backdrop itself. Dragging from inside the panel (a crop, a text selection) and releasing outside
 * no longer closes it. Spread the result on the backdrop element; `enabled: false` turns it off.
 */
export function useBackdropClose(onClose: () => void, enabled = true) {
  const downInPanel = useRef(false) // the press started inside the panel
  const upInPanel = useRef(false) // the press ended inside the panel

  return {
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      downInPanel.current = e.target !== e.currentTarget
    },
    onMouseUp: (e: MouseEvent<HTMLElement>) => {
      upInPanel.current = e.target !== e.currentTarget
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      const fromPanel = downInPanel.current || upInPanel.current
      downInPanel.current = false
      upInPanel.current = false
      if (!enabled || fromPanel || e.target !== e.currentTarget) return
      onClose()
    },
  }
}
