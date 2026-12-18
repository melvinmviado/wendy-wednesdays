import type { MouseEvent } from 'react'
import { BadgeCheck } from 'lucide-react'
import type { RankedPlayer, RankMovement as Movement } from '@/utils/ranking'
import { Avatar } from '@/components/Avatar'
import { RankBadge, rankLabelSpoken } from '@/components/RankBadge'
import { RankMovement } from '@/components/RankMovement'

interface LeaderboardRowProps {
  player: RankedPlayer
  movement?: Movement
  isMe: boolean
  /** Without it the name is plain text (no stats to open). */
  onSelect?: () => void
}

const TONES = {
  1: { row: 'bg-gold/10 hover:bg-gold/15', ink: 'text-gold' },
  2: { row: 'bg-silver/10 hover:bg-silver/15', ink: 'text-silver' },
  3: { row: 'bg-bronze/10 hover:bg-bronze/15', ink: 'text-bronze' },
} as Record<number, { row: string; ink: string }>

const weeks = (n: number) => `${n} ${n === 1 ? 'wk' : 'wks'}`

export const rowId = (playerId: string) => `standings-row-${playerId}`

/**
 * One standings row. The player name is a real button (keyboard and screen readers). Pointer users
 * can also click anywhere on the row: the <tr> has a plain onClick, with no role or tabIndex, so
 * table navigation still reads the plain cells. It doesn't rely on a positioned <tr>, which older
 * WebKit doesn't treat as a containing block.
 */
export function LeaderboardRow({ player, movement, isMe, onSelect }: LeaderboardRowProps) {
  const podium = player.totalPoints > 0 ? TONES[player.rank] : undefined
  const tone = podium ?? { row: 'hover:bg-raised', ink: 'text-ink' }
  const points = player.totalPoints.toLocaleString()
  const nameClass = `block truncate ${podium ? `font-bold ${tone.ink}` : 'font-semibold text-ink'}`
  // The name button handles its own clicks (and Enter/Space); ignore those and text selections here
  const onRowClick = onSelect
    ? (e: MouseEvent<HTMLTableRowElement>) => {
        if ((e.target as Element).closest('button, a, input')) return
        if (window.getSelection()?.toString()) return
        onSelect()
      }
    : undefined

  return (
    <tr
      id={rowId(player.id)}
      onClick={onRowClick}
      className={`transition-colors ${onSelect ? 'cursor-pointer' : ''} ${tone.row} ${isMe ? 'bg-brand-soft/60' : ''}`}
    >
      <td className={`py-3 pl-2 pr-1 text-center align-middle sm:pl-4 ${isMe ? 'shadow-[inset_3px_0_0_var(--color-brand-hover)]' : ''}`}>
        <div className="flex items-center justify-center">
          <RankBadge rank={player.rank} points={player.totalPoints} tied={player.tied} />
        </div>
      </td>

      <td className="px-1 py-3 text-center align-middle">
        <RankMovement movement={movement} />
      </td>

      <td className="w-full max-w-0 px-2 py-3 align-middle sm:px-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Avatar name={player.name} avatarUrl={player.avatarUrl} size={32} fallbackClassName={`bg-raised ${tone.ink}`} />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              {onSelect ? (
                <button
                  type="button"
                  onClick={onSelect}
                  aria-label={`${player.name}, ${rankLabelSpoken(player.rank, player.tied)}, ${points} points. Open stats`}
                  className="min-w-0 cursor-pointer rounded text-left"
                >
                  <span className={nameClass} title={player.name}>{player.name}</span>
                </button>
              ) : (
                <span className={`min-w-0 ${nameClass}`}>{player.name}</span>
              )}
              {player.isClaimed && (
                <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-label="Claimed by the player" role="img" />
              )}
              {isMe && (
                <span className="shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-xs font-bold leading-none text-brand-ink">You</span>
              )}
            </div>
            <span className="block text-xs text-muted tabular-nums sm:hidden">{weeks(player.weeksPlayed)}</span>
          </div>
        </div>
      </td>

      <td className="hidden py-3 pl-1 pr-2 text-right align-middle tabular-nums text-ink-soft sm:table-cell">
        {player.weeksPlayed}
      </td>

      <td className="py-3 pl-1 pr-3 text-right align-middle text-lg font-black tabular-nums sm:pr-5">
        <span className={tone.ink}>{points}</span>
      </td>
    </tr>
  )
}
