import { Link } from 'react-router'
import { SearchX } from 'lucide-react'
import { PublicTopNav } from '../components/PublicTopNav'
import { buttonClass } from '../components/ui/Button'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Any public URL the app doesn't know (a typo, an old link). "/" and the auth returns never land here. */
export function NotFoundPage() {
  useDocumentTitle('Page not found · Wendy Wednesdays')
  return (
    <div className="min-h-screen bg-ground text-ink">
      <PublicTopNav />
      <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-12 sm:px-6">
        <SearchX className="h-8 w-8 text-muted" aria-hidden="true" />
        <h1 className="text-3xl font-black tracking-tight">Page not found</h1>
        <p className="text-ink-soft">There's nothing at this address. The link may have a typo, or the page has moved.</p>
        <nav aria-label="Where to go" className="flex flex-wrap gap-2">
          <Link to="/" className={buttonClass({ variant: 'primary' })}>Leaderboard</Link>
          <Link to="/courts" className={buttonClass({ variant: 'secondary' })}>This week's courts</Link>
          <Link to="/rules" className={buttonClass({ variant: 'secondary' })}>Rules &amp; FAQ</Link>
        </nav>
      </main>
    </div>
  )
}
