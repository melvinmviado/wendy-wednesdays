import type { ResultTeam } from '@/types/leaderboard'
import { getTeamOverallRank } from '@/utils/scoring'
import { medalChip, ordinal, resultCourtLabel, sharedPoints } from './resultLabels'

interface CourtResultCardProps {
  courtNumber: number
  teams: ResultTeam[]
}

const Points = ({ value }: { value: number }) => (
  <span className="shrink-0 tabular-nums font-black text-ink">
    {value}
    <span className="ml-1 text-sm font-semibold text-muted">pts</span>
  </span>
)

/**
 * One court: who won and who lost it, with each team's overall place for the week ("Won · 3rd
 * overall"), so the chip isn't read as a place on this court. Partners share their points.
 */
export function CourtResultCard({ courtNumber, teams }: CourtResultCardProps) {
  const label = resultCourtLabel(courtNumber)
  return (
    <section aria-label={`${label} results`} className="rounded-xl border border-line bg-surface overflow-hidden">
      <h4 className="px-4 py-2.5 border-b border-line bg-ground text-sm font-semibold text-ink-soft">{label}</h4>
      <ul className="divide-y divide-line">
        {teams.map((team) => {
          const won = team.finishOrder === 1
          const place = getTeamOverallRank(courtNumber, won ? 1 : 2)
          const shared = sharedPoints(team.players)
          return (
            <li key={team.finishOrder} className="flex items-start gap-3 p-3 sm:p-4">
              <span
                aria-hidden="true"
                className={`flex h-7 min-w-9 shrink-0 items-center justify-center rounded-md px-1.5 text-sm font-black tabular-nums ${medalChip(place)}`}
              >
                {ordinal(place)}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {won ? 'Won' : 'Lost'} · {ordinal(place)} overall
                </p>
                <div className="flex items-center gap-3">
                  <ul className="flex min-w-0 flex-1 flex-col gap-1">
                    {team.players.map((p) => (
                      <li key={p.playerId} className="flex items-baseline justify-between gap-3 min-w-0">
                        <span className="truncate font-semibold text-ink" title={p.name}>
                          {p.name}
                        </span>
                        {shared === null && <Points value={p.points} />}
                      </li>
                    ))}
                  </ul>
                  {shared !== null && <Points value={shared} />}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
