import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { ADMIN_ROUTES } from '@/pages/admin/adminRoutes'
import { AppLink } from './AppLink'

interface StandingsStatusProps {
  loading: boolean
  /** True once the database has answered at least once (always true in demo mode). */
  loaded: boolean
  error: string | null
  playerCount: number
  isAdmin: boolean
  onRetry: () => void
}

const SKELETON_ROWS = 8

/**
 * Loading, error and empty states for the standings. Returns null when the table should simply
 * show. Visitors get a plain message; the database's own error text is shown to admins only.
 * Loading shows rows of the real row height, so the page doesn't jump when the standings land.
 */
export function StandingsStatus({ loading, loaded, error, playerCount, isAdmin, onRetry }: StandingsStatusProps) {
  if (error) {
    const stale = playerCount > 0
    return (
      <Alert
        tone="error"
        title={stale ? "Couldn't refresh the standings. Showing the last copy we had." : "Couldn't load the standings."}
        onRetry={onRetry}
      >
        {isAdmin ? `Details: ${error}` : undefined}
      </Alert>
    )
  }
  if (!loaded && playerCount === 0) {
    return (
      <div role="status" className="overflow-hidden rounded-xl border border-line bg-surface">
        <span className="sr-only">{loading ? 'Loading the standings…' : 'Waiting for the standings…'}</span>
        <ul aria-hidden="true" className="divide-y divide-line">
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className="flex h-16 items-center sm:h-[61px] gap-3 px-3 sm:px-5">
              <span className="h-9 w-9 rounded-lg bg-raised motion-safe:animate-pulse" />
              <span className="h-8 w-8 rounded-full bg-raised motion-safe:animate-pulse" />
              <span className="h-4 flex-1 rounded bg-raised motion-safe:animate-pulse" />
              <span className="h-5 w-10 rounded bg-raised motion-safe:animate-pulse" />
            </li>
          ))}
        </ul>
      </div>
    )
  }
  if (loaded && playerCount === 0) {
    return (
      <EmptyState
        title="No players on the roster yet."
        action={
          isAdmin ? (
            <AppLink to={ADMIN_ROUTES.players} className="font-semibold text-ink underline underline-offset-2">
              Add players
            </AppLink>
          ) : undefined
        }
      >
        {isAdmin ? undefined : 'Check back after the first week.'}
      </EmptyState>
    )
  }
  return null
}
