import type { ReactNode } from 'react'
import { Link, useInRouterContext } from 'react-router'

/** A client-side Link inside a router, a plain anchor outside one (components rendered alone in tests). */
export function AppLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const inRouter = useInRouterContext()
  return inRouter ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <a href={to} className={className}>
      {children}
    </a>
  )
}
