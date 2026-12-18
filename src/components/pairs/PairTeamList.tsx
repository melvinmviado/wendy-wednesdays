import { Users } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { PAIR_TEAMS_EMPTY, PAIR_TEAMS_EMPTY_CLOSED } from '@/content/pairRegistration'
import type { PairTeam } from '@/types/pairs'
import { teamName } from '@/utils/pairNights'

interface PairTeamListProps {
  teams: PairTeam[]
  myTeamId: string | null
  /** Registration has closed: the empty state says no teams were added. */
  closed?: boolean
}

/** Everyone registered for the night, in the order they signed up. Capacity is shown once, in the header. */
export function PairTeamList({ teams, myTeamId, closed = false }: PairTeamListProps) {
  return (
    <section aria-label="Registered teams" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-ink">Teams</h2>
      {teams.length === 0 ? (
        <EmptyState icon={Users} title={closed ? PAIR_TEAMS_EMPTY_CLOSED : PAIR_TEAMS_EMPTY} />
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
