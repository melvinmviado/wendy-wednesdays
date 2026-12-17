import { Avatar } from '@/components/Avatar'
import type { PairTeam } from '@/types/pairs'
import { teamName, teamSpotsLeft } from '@/utils/pairNights'

interface PairTeamListProps {
  teams: PairTeam[]
  capacity: number
  myTeamId: string | null
}

/** Everyone registered for the night, in the order they signed up, and the spots left. */
export function PairTeamList({ teams, capacity, myTeamId }: PairTeamListProps) {
  const left = teamSpotsLeft(capacity, teams.length)
  return (
    <section aria-label="Registered teams" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold text-ink">Teams</h3>
        <p className="text-sm text-ink-soft">{left === 0 ? 'Full' : `${left} team ${left === 1 ? 'spot' : 'spots'} remaining`}</p>
      </div>
      {teams.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-muted">No teams yet. Be the first to register.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
          {teams.map((t, i) => (
            <li key={t.teamId} className="flex items-center gap-3 px-4 py-3">
              <span className="w-6 shrink-0 text-right text-sm font-bold tabular-nums text-muted">{i + 1}</span>
              <span className="flex shrink-0 -space-x-2">
                {t.players.map((pl) => (
                  <Avatar key={pl.playerId} name={pl.name} avatarUrl={pl.avatarUrl} size={32} />
                ))}
              </span>
              <span className="min-w-0 flex-1 font-semibold text-ink wrap-break-word">{teamName(t.players)}</span>
              {t.teamId === myTeamId && <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold text-ink">You</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
