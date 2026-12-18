import { ArrowUpDown } from 'lucide-react'
import type { CourtData } from '@/types/leaderboard'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import { Button } from '@/components/ui/Button'
import { TeamBlock } from './TeamBlock'

type CourtCardProps = {
  court: CourtData
  w: Pick<
    WeeklyEntry,
    'selectedSlotId' | 'pickedSlotId' | 'nextEmptySlot' | 'handleSlotTap' | 'handleRemoveFromSlot' | 'handleAdjustTeamPoints' | 'setTeamPoints' | 'handleSwapTeams'
  >
}

/** One court: its header (with Swap 1st/2nd) and its two teams. A container, so slots sit side by side only when there is room. */
export function CourtCard({ court, w }: CourtCardProps) {
  const n = court.courtNumber
  const filled = court.slots.filter((s) => s.playerId).length
  const teamProps = {
    court,
    targetSlotId: w.selectedSlotId,
    pickedSlotId: w.pickedSlotId,
    nextSlotId: w.nextEmptySlot?.slotId ?? null,
    onSlotTap: w.handleSlotTap,
    onRemoveSlot: w.handleRemoveFromSlot,
  }
  return (
    <article className="@container flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-ground px-4 py-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-9 w-11 items-center justify-center rounded-md text-base font-black ${n === 1 ? 'bg-gold text-ground' : 'bg-brand-soft text-ink'}`}
            aria-hidden="true"
          >
            C{n}
          </span>
          <h4 className="text-lg font-black text-ink">
            Court {n}
            {n === 1 && <span className="ml-2 rounded bg-gold/20 px-1.5 py-0.5 text-sm font-semibold text-gold">Top Court</span>}
          </h4>
          <span className={`rounded-md px-2 py-1 text-sm font-semibold tabular-nums ${filled === 4 ? 'bg-raised text-ok' : 'bg-brand-soft text-ink'}`}>
            {filled}/4
            <span className="sr-only"> players</span>
          </span>
        </div>
        <Button
          onClick={() => w.handleSwapTeams(n)}
          disabled={filled === 0}
          aria-label={`Swap 1st/2nd place teams on Court ${n}`}
          title="The two teams trade places; the points stay with the places"
        >
          <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
          Swap 1st/2nd
        </Button>
      </header>
      <div className="divide-y divide-line">
        {([1, 2] as const).map((place) => (
          <TeamBlock
            key={place}
            {...teamProps}
            place={place}
            onAdjust={(d) => w.handleAdjustTeamPoints(n, place, d)}
            onSetPoints={(p) => w.setTeamPoints(n, place, p)}
          />
        ))}
      </div>
    </article>
  )
}
