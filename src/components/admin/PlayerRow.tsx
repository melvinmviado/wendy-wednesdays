import React from 'react'
import { Archive, ArchiveRestore, BadgeCheck, Pencil } from 'lucide-react'
import type { PlayerAdmin } from '../../hooks/usePlayerAdmin'
import type { PlayerScore } from '../../types/leaderboard'
import { buttonClass } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/LoadingState'
import { RoleBadges } from '../RoleBadge'
import { PlayerActionsMenu } from './PlayerActionsMenu'

interface PlayerRowProps {
  player: PlayerScore
  admin: PlayerAdmin
  /** Linked to an account (from the roster, or the claims queue for archived players). */
  hasAccount: boolean
}

// Visible from sm up; on a phone the same actions are in the ⋯ menu.
const quick = buttonClass({ variant: 'quiet', className: 'hidden sm:inline-flex px-3' })

/** One player: name, badges, quick actions (wider screens) and the ⋯ menu. Dimmed and locked while an action runs. */
export const PlayerRow: React.FC<PlayerRowProps> = ({ player: p, admin, hasAccount }) => {
  const archived = Boolean(p.archivedAt)
  const busy = admin.pendingIds.has(p.id)
  const restore = () => void admin.restore(p)

  return (
    <li aria-busy={busy || undefined} className={`flex items-center gap-2 py-1 pl-4 pr-1 ${busy ? 'opacity-60' : ''}`}>
      <span title={p.name} className={`min-w-0 flex-1 truncate font-medium ${archived ? 'text-ink-soft' : 'text-ink'}`}>
        {p.name}
      </span>
      {hasAccount && (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-soft" title="Has an account">
          <BadgeCheck className="h-4 w-4 text-ok" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Account</span>
        </span>
      )}
      <RoleBadges roles={p.role ? [p.role] : []} />
      {busy && (
        <span role="status" className="shrink-0">
          <Spinner />
          <span className="sr-only">Saving {p.name}…</span>
        </span>
      )}
      <button type="button" className={quick} disabled={busy} onClick={() => admin.openDialog('rename', p)}>
        <Pencil className="h-4 w-4" aria-hidden="true" /> Rename{' '}<span className="sr-only">{p.name}</span>
      </button>
      {archived ? (
        <button type="button" className={quick} disabled={busy} onClick={restore}>
          <ArchiveRestore className="h-4 w-4" aria-hidden="true" /> Restore{' '}<span className="sr-only">{p.name}</span>
        </button>
      ) : (
        <button type="button" className={quick} disabled={busy} onClick={() => admin.openDialog('archive', p)}>
          <Archive className="h-4 w-4" aria-hidden="true" /> Archive{' '}<span className="sr-only">{p.name}</span>
        </button>
      )}
      <PlayerActionsMenu
        playerName={p.name}
        disabled={busy}
        onRename={() => admin.openDialog('rename', p)}
        onSetRole={() => admin.openDialog('role', p)}
        onArchive={() => admin.openDialog('archive', p)}
        onRestore={archived ? restore : undefined}
        onDelete={() => admin.openDialog('delete', p)}
      />
    </li>
  )
}
