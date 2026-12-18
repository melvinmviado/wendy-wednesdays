import type { MouseEvent } from 'react'
import { buttonClass } from '@/components/ui/Button'

export interface JumpTarget {
  id: string
  label: string
}

/**
 * "On this page" links for a long admin page. Scrolls to the section and moves focus there (the
 * target needs tabIndex={-1}), without touching the URL.
 */
export function EventJumpNav({ targets }: { targets: JumpTarget[] }) {
  const jump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    e.preventDefault()
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView?.({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
    el.focus({ preventScroll: true })
  }
  return (
    <nav aria-label="On this page" className="flex flex-wrap gap-2">
      {targets.map((t) => (
        <a key={t.id} href={`#${t.id}`} onClick={(e) => jump(e, t.id)} className={buttonClass({ variant: 'secondary', size: 'sm', className: 'min-h-11' })}>
          {t.label}
        </a>
      ))}
    </nav>
  )
}
