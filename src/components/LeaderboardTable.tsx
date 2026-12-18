import { useMemo } from 'react'
import type { PlayerScore } from '@/types/leaderboard'
import type { SelectedPlayer } from '@/components/PlayerStatsModal'
import { rankPlayers, type RankMovement as Movement } from '@/utils/ranking'
import { LeaderboardRow } from '@/components/leaderboard/LeaderboardRow'

interface LeaderboardTableProps {
  players: PlayerScore[]
  searchQuery?: string
  onSelectPlayer?: (selected: SelectedPlayer) => void
  movement?: Map<string, Movement>
  /** The signed-in user's claimed player: their row is highlighted and marked "You". */
  myPlayerId?: string | null
}

/** Filters by name, keeping each player's true rank. */
export function filterRanked<T extends { name: string }>(rows: T[], query: string): T[] {
  const q = query.trim().toLowerCase()
  return q ? rows.filter((p) => p.name.toLowerCase().includes(q)) : rows
}

const TH = 'py-3 text-sm font-semibold text-ink-soft'

/**
 * The season standings. table-fixed with set widths for everything but the name, so the name
 * column takes what is left at 375 px and truncates instead of pushing Points off screen.
 */
export function LeaderboardTable({ players, searchQuery = '', onSelectPlayer, movement, myPlayerId }: LeaderboardTableProps) {
  // Sorted by season points, with competition ranks (ties share a rank)
  const rankedPlayers = useMemo(() => rankPlayers(players), [players])
  const filteredPlayers = useMemo(() => filterRanked(rankedPlayers, searchQuery), [rankedPlayers, searchQuery])

  return (
    <div className="w-full overflow-hidden rounded-xl border border-line bg-surface">
      <table className="w-full table-fixed border-collapse text-left text-base">
        <thead>
          <tr className="border-b border-line bg-ground">
            <th scope="col" className={`${TH} w-16 pl-2 pr-1 text-center sm:w-20 sm:pl-4`}>
              Rank
            </th>
            <th scope="col" className={`${TH} w-11 px-1`}>
              <span className="sr-only">Change since last week</span>
            </th>
            <th scope="col" className={`${TH} px-2 sm:px-3`}>
              Player
            </th>
            <th scope="col" className={`${TH} hidden w-16 pl-1 pr-2 text-right sm:table-cell`}>
              <abbr title="Weeks played" className="no-underline">Wks</abbr>
            </th>
            <th scope="col" className={`${TH} w-16 pl-1 pr-3 text-right sm:w-24 sm:pr-5`}>
              Points
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {filteredPlayers.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-12 text-center text-muted">
                No players found matching "{searchQuery}"
              </td>
            </tr>
          ) : (
            filteredPlayers.map((player) => {
              // Players with no points yet get no indicator
              const move = player.totalPoints > 0 ? movement?.get(player.id) : undefined
              return (
                <LeaderboardRow
                  key={player.id}
                  player={player}
                  movement={move}
                  isMe={!!myPlayerId && player.id === myPlayerId}
                  onSelect={
                    onSelectPlayer
                      ? () => onSelectPlayer({ player, rank: player.rank, tied: player.tied, movement: move })
                      : undefined
                  }
                />
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
