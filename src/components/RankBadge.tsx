import React from 'react'
import { Trophy, Medal, Award, type LucideIcon } from 'lucide-react'

interface RankBadgeProps {
  points: number
  rank: number
  tied?: boolean
}

const BASE = 'inline-flex items-center justify-center gap-1 min-w-[2.25rem] h-9 px-2 rounded-lg text-sm tabular-nums'

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 22 -> "22nd". */
export function ordinal(n: number): string {
  const tens = n % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${suffix}`
}

/** What a screen reader hears for a rank: "2nd", or "tied 2nd" (the badge shows "T2"). */
export const rankLabelSpoken = (rank: number, tied: boolean) => (tied ? `tied ${ordinal(rank)}` : ordinal(rank))

const PODIUM: Record<number, { cls: string; icon: LucideIcon; title: string }> = {
  1: { cls: 'bg-gold', icon: Trophy, title: '1st Place - Gold' },
  2: { cls: 'bg-silver', icon: Medal, title: '2nd Place - Silver' },
  3: { cls: 'bg-bronze', icon: Award, title: '3rd Place - Bronze' },
}

export const RankBadge: React.FC<RankBadgeProps> = ({ rank, points, tied = false }) => {
  const text = (
    <>
      <span aria-hidden="true">{tied ? `T${rank}` : `${rank}`}</span>
      <span className="sr-only">{rankLabelSpoken(rank, tied)}</span>
    </>
  )
  const podium = points > 0 ? PODIUM[rank] : undefined

  if (podium) {
    const Icon = podium.icon
    return (
      <div className={`${BASE} ${podium.cls} text-ground font-black`} title={podium.title}>
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {text}
      </div>
    )
  }

  return (
    <div className={`${BASE} bg-raised text-ink-soft font-semibold`} title={`Rank ${rank}`}>
      {text}
    </div>
  )
}
