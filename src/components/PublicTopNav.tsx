import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { WebsiteLogo } from './WebsiteLogo'

/** The top bar of the standalone public pages (court board, rules, not found): logo and a way home. */
export function PublicTopNav({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="Main" className={`sticky top-0 z-30 w-full border-b border-line bg-ground ${className}`}>
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 text-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <WebsiteLogo size="sm" />
          <span className="hidden font-bold text-ink sm:inline">Wendy Wednesdays</span>
        </div>
        <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-ink-soft transition-colors hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Leaderboard
        </Link>
      </div>
    </nav>
  )
}
