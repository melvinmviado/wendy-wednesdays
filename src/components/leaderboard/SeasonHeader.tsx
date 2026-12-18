import { useMemo } from 'react'
import type { PlayerScore } from '@/types/leaderboard'
import { SEASON_WEEKS } from '@/utils/playerStats'
import { WebsiteLogo } from '@/components/WebsiteLogo'

interface SeasonHeaderProps {
  players: PlayerScore[]
  /** Highest week with recorded scores; null when unknown (demo mode, still loading) or none yet. */
  latestWeek: number | null
  /** A holiday break is on (or coming up). */
  paused?: boolean
}

/** "After week 5 of 8", "Season paused · after week 5 of 8", or a neutral line when there is no data. */
export function seasonStatus(latestWeek: number | null, paused = false): string {
  const after = latestWeek ? `after week ${latestWeek} of ${SEASON_WEEKS}` : null
  if (paused) return after ? `Season paused · ${after}` : 'Season paused'
  return after ? `After week ${latestWeek} of ${SEASON_WEEKS}` : 'Season standings'
}

/** Title, the season's status and three headline numbers. Compact on phones so the first row stays above the fold. */
export function SeasonHeader({ players, latestWeek, paused = false }: SeasonHeaderProps) {
  const stats = useMemo(() => {
    const totalPlayers = players.length
    const topScore = players.reduce((max, p) => Math.max(max, p.totalPoints), 0)
    const totalPointsSum = players.reduce((acc, p) => acc + p.totalPoints, 0)
    const avgPoints = totalPlayers > 0 ? Math.round(totalPointsSum / totalPlayers) : 0
    return { totalPlayers, topScore, avgPoints }
  }, [players])

  const stat = 'text-xl font-black tabular-nums sm:text-3xl'
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <div className="flex min-w-0 items-center gap-5">
        {/* The nav already shows the logo; the hero copy only from sm up */}
        <div className="hidden sm:block">
          <WebsiteLogo size="xl" />
        </div>
        <div className="min-w-0">
          <h1 className="min-w-0 text-2xl font-black tracking-tight text-ink [text-wrap:balance] wrap-break-word sm:text-5xl">
            Wendy Wednesdays
          </h1>
          <p className="mt-0.5 text-sm text-ink-soft sm:mt-2 sm:text-base">{seasonStatus(latestWeek, paused)}</p>
        </div>
      </div>

      <dl className="flex gap-6 sm:gap-8 sm:text-right">
        <div>
          <dt className="text-xs text-muted sm:text-sm">Players</dt>
          <dd className={`${stat} text-ink`}>{stats.totalPlayers}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted sm:text-sm">Top score</dt>
          <dd className={`${stat} text-gold`}>{stats.topScore.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted sm:text-sm">Average</dt>
          <dd className={`${stat} text-ink`}>{stats.avgPoints.toLocaleString()}</dd>
        </div>
      </dl>
    </header>
  )
}
