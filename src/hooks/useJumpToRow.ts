import { useCallback, useEffect, useState } from 'react'
import { prefersReducedMotion } from '@/utils/motion'

/**
 * Scrolls a table row into view and focuses its first button. `clear` runs first (e.g. to empty a
 * search that hides the row); the jump then happens after the next render.
 */
export function useJumpToRow(rowId: string | null, clear?: () => void) {
  const [pending, setPending] = useState(0)

  useEffect(() => {
    if (!pending || !rowId) return
    const row = document.getElementById(rowId)
    if (!row) return
    row.scrollIntoView?.({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    row.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }, [pending, rowId])

  return useCallback(() => {
    clear?.()
    setPending((n) => n + 1)
  }, [clear])
}
