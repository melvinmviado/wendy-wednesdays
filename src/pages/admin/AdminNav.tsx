import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { ADMIN_NAV, type AdminSection } from './adminTasks'

const item =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors'

/**
 * The admin header: back to the leaderboard, then one link per section with aria-current on the
 * current one. A single row that scrolls sideways on a phone; the current item is scrolled into view.
 */
export function AdminNav({ current }: { current: AdminSection | null }) {
  const currentRef = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [current])

  return (
    <div className="mx-auto flex max-w-2xl items-center gap-1 overflow-x-auto px-2 py-1.5 sm:px-4">
      <Link to="/" className={`${item} text-ink-soft hover:text-ink`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Leaderboard
      </Link>
      <span className="mx-1 h-6 w-px shrink-0 bg-line" aria-hidden="true" />
      <nav aria-label="Admin sections">
        <ul className="flex items-center gap-1">
          {ADMIN_NAV.map(({ id, label, path, icon: Icon }) => {
            const active = id === current
            return (
              <li key={id}>
                <Link
                  ref={active ? currentRef : undefined}
                  to={path}
                  aria-current={active ? 'page' : undefined}
                  className={`${item} ${active ? 'bg-raised text-ink shadow-[inset_0_-2px_0_var(--color-brand)]' :'text-ink-soft hover:bg-raised hover:text-ink'}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
