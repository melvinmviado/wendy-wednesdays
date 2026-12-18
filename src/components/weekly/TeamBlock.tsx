import React from 'react'
import { Minus, Plus, Trophy, Medal } from 'lucide-react'
import type { CourtData } from '@/types/leaderboard'
import { iconButtonClass } from '@/components/ui/IconButton'
import { SlotCell } from './SlotCell'
import { PointsInput } from './PointsInput'

interface TeamBlockProps {
  court: CourtData
  place: 1 | 2
  targetSlotId: string | null
  pickedSlotId: string | null
  nextSlotId: string | null
  onAdjust: (delta: number) => void
  onSetPoints: (points: number) => void
  onSlotTap: (slotId: string) => void
  onRemoveSlot: (slotId: string) => void
}

// A team's heading, its shared points (type a number or step by 1) and its two player slots.
export const TeamBlock: React.FC<TeamBlockProps> = ({
  court,
  place,
  targetSlotId,
  pickedSlotId,
  nextSlotId,
  onAdjust,
  onSetPoints,
  onSlotTap,
  onRemoveSlot,
}) => {
  const first = place === 1
  const points = first ? court.firstPlacePoints : court.secondPlacePoints
  const slots = court.slots.filter((s) => s.teamPlace === place)
  const ordinal = first ? '1st' : '2nd'
  const who = `both ${ordinal} place players on Court ${court.courtNumber}`

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {first ? <Trophy className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" /> : <Medal className="h-5 w-5 shrink-0 text-silver" aria-hidden="true" />}
          <h5 className={`text-base font-bold ${first ? 'text-gold' : 'text-silver'}`}>
            {first ? '1st Place Team (Winners)' : '2nd Place Team (Runners-Up)'}
          </h5>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-line bg-ground p-1">
          <button type="button" onClick={() => onAdjust(-1)} className={iconButtonClass('quiet')} title={`Minus 1 point for ${who}`} aria-label={`Minus 1 point for ${who}`}>
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <PointsInput value={points} label={`Points for ${who}`} onChange={onSetPoints} />
          <button type="button" onClick={() => onAdjust(1)} className={iconButtonClass('quiet')} title={`Add 1 point for ${who}`} aria-label={`Add 1 point for ${who}`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2">
        {slots.map((slot) => (
          <SlotCell
            key={slot.slotId}
            slot={slot}
            place={place}
            courtNumber={court.courtNumber}
            isTargeted={targetSlotId === slot.slotId}
            isPicked={pickedSlotId === slot.slotId}
            isNext={nextSlotId === slot.slotId}
            onTap={() => onSlotTap(slot.slotId)}
            onRemove={() => onRemoveSlot(slot.slotId)}
          />
        ))}
      </div>
    </div>
  )
}
