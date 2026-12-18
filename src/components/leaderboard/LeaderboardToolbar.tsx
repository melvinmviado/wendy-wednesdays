import { useRef } from 'react'
import { CheckSquare, LocateFixed, RefreshCw, RotateCcw, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { inputClass } from '@/components/ui/Field'

interface LeaderboardToolbarProps {
  searchQuery: string
  onSearch: (query: string) => void
  /** Players listed after filtering, and in total: announced politely while searching. */
  shown: number
  total: number
  isAdmin: boolean
  isConfigured: boolean
  refreshing: boolean
  onRecordWeek: () => void
  onRefresh: () => void
  onResetDemo: () => void
  /** Set when the signed-in user has a claimed player on the board. */
  onJumpToMe?: () => void
}

/** Search box plus the leaderboard's actions (jump to my row, record a week, refresh, or reset the demo data). */
export function LeaderboardToolbar(p: LeaderboardToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const empty = p.total === 0
  return (
    <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={p.searchQuery}
          onChange={(e) => p.onSearch(e.target.value)}
          disabled={empty}
          placeholder="Search players"
          aria-label="Search player name"
          className={`${inputClass} min-h-11 pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden`}
        />
        {p.searchQuery && (
          <IconButton
            label="Clear search"
            icon={X}
            className="absolute right-0 top-1/2 -translate-y-1/2"
            onClick={() => {
              p.onSearch('')
              inputRef.current?.focus()
            }}
          />
        )}
        <p className="sr-only" aria-live="polite">
          {p.searchQuery.trim() ? `${p.shown} of ${p.total} players` : ''}
        </p>
      </div>

      {p.onJumpToMe && (
        <Button onClick={p.onJumpToMe} aria-label="Jump to my row" className="px-3">
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">My row</span>
        </Button>
      )}

      {p.isAdmin && (
        <Button onClick={p.onRecordWeek} aria-label="Record a week" className="px-3">
          <CheckSquare className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Record week</span>
        </Button>
      )}

      {p.isConfigured ? (
        <IconButton
          label="Refresh the standings"
          icon={RefreshCw}
          onClick={p.onRefresh}
          disabled={p.refreshing}
          aria-busy={p.refreshing || undefined}
          className={p.refreshing ? '[&_svg]:motion-safe:animate-spin' : ''}
        />
      ) : (
        p.isAdmin && <IconButton label="Reset the demo standings" icon={RotateCcw} onClick={p.onResetDemo} />
      )}
    </div>
  )
}
