import React from 'react'
import { Archive, Search } from 'lucide-react'
import type { PlayerAdmin } from '../../hooks/usePlayerAdmin'
import type { PlayerScore } from '../../types/leaderboard'
import { Alert } from '@/components/ui/Alert'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { inputClass } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/LoadingState'
import { PlayerRow } from './PlayerRow'

interface PlayerListProps {
  /** Active players matching the search, A-Z. */
  activeRows: PlayerScore[]
  /** Archived players matching the search, A-Z (listed only while "Show archived" is on). */
  archivedRows: PlayerScore[]
  activeCount: number
  archivedCount: number
  admin: PlayerAdmin
  /** Player ids linked to an account, for archived rows (active rows carry isClaimed). */
  linkedIds: ReadonlySet<string>
  query: string
  onQuery: (q: string) => void
  loading: boolean
  error: string | null
  onRetry: () => void
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Search, "Show archived", the active list and the archived list. Loading, error and empty states included. */
export const PlayerList: React.FC<PlayerListProps> = (props) => {
  const { activeRows, archivedRows, activeCount, archivedCount, admin, linkedIds, query, onQuery, loading, error, onRetry } = props
  const searching = query.trim() !== ''
  const hiddenArchivedMatches = searching && !admin.showArchived ? archivedRows.length : 0
  const rows = (list: PlayerScore[], label: string) => (
    <ul aria-label={label} className="divide-y divide-line rounded-xl border border-line bg-surface">
      {list.map((p) => (
        <PlayerRow key={p.id} player={p} admin={admin} hasAccount={Boolean(p.isClaimed) || linkedIds.has(p.id)} />
      ))}
    </ul>
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search players…" aria-label="Search players" className={`${inputClass} pl-9`} />
        </div>
        <button
          type="button"
          onClick={admin.toggleArchived}
          aria-pressed={admin.showArchived}
          className={buttonClass({ variant: 'secondary', className: `shrink-0 px-3 ${admin.showArchived ? 'bg-raised' : ''}` })}
        >
          <Archive className="h-4 w-4" aria-hidden="true" />
          Show archived
        </button>
      </div>

      <p className="text-sm text-ink-soft" aria-live="polite">
        {searching ? `Showing ${activeRows.length} of ${plural(activeCount, 'active player')}` : plural(activeCount, 'active player')}
        {admin.showArchived && ` · ${searching ? `${archivedRows.length} of ${archivedCount}` : archivedCount} archived`}
      </p>

      {error && <Alert tone="error" title="Couldn't load players" onRetry={onRetry}>{error}</Alert>}
      {loading && activeRows.length === 0 && <LoadingState label="Loading players…" boxed />}
      {activeRows.length === 0 && !loading && !error && (
        <EmptyState title={searching ? 'No active players match your search.' : 'No players yet.'} />
      )}
      {hiddenArchivedMatches > 0 && (
        <p className="text-sm text-ink-soft">
          {hiddenArchivedMatches === 1 ? '1 archived player matches.' : `${hiddenArchivedMatches} archived players match.`}{' '}
          <button type="button" onClick={() => admin.setShowArchived(true)} className="min-h-11 cursor-pointer font-semibold text-ink underline underline-offset-2">
            Show archived
          </button>
        </p>
      )}
      {activeRows.length > 0 && rows(activeRows, 'Active players')}

      {admin.showArchived && (
        <section aria-labelledby="archived-players-heading" className="mt-2 flex flex-col gap-2">
          <h3 id="archived-players-heading" className="text-sm font-semibold text-ink-soft">
            Archived players ({searching ? `${archivedRows.length} of ${archivedCount}` : archivedCount})
          </h3>
          {admin.archivedError && (
            <Alert tone="error" title="Couldn't load archived players" onRetry={() => void admin.loadArchived()}>
              {admin.archivedError}
            </Alert>
          )}
          {admin.archivedLoading && archivedRows.length === 0 && <LoadingState label="Loading archived players…" />}
          {!admin.archivedLoading && !admin.archivedError && archivedRows.length === 0 && (
            <p className="text-sm text-muted">{searching ? 'No archived players match your search.' : 'No archived players.'}</p>
          )}
          {archivedRows.length > 0 && rows(archivedRows, 'Archived players')}
        </section>
      )}
    </div>
  )
}
