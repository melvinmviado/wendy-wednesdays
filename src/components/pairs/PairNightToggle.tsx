import type { PairNight } from '@/types/pairs'
import { weekdayDate } from '@/utils/pairNights'

interface PairNightToggleProps {
  nights: PairNight[]
  selected: string | null
  onSelect: (sessionDate: string) => void
}

/** One pill per Fixed Pairing Night, in the Results week-picker style. Hidden when there is only one. */
export function PairNightToggle({ nights, selected, onSelect }: PairNightToggleProps) {
  if (nights.length < 2) return null
  return (
    <div role="tablist" aria-label="Select night" className="flex gap-2 overflow-x-auto overscroll-x-contain pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
      {nights.map((n) => (
        <button
          key={n.sessionDate}
          type="button"
          role="tab"
          aria-selected={selected === n.sessionDate}
          onClick={() => onSelect(n.sessionDate)}
          className={`shrink-0 min-h-10 px-4 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
            selected === n.sessionDate
              ? 'bg-brand text-brand-ink border-brand'
              : 'bg-surface text-ink-soft border-line hover:text-ink hover:bg-raised'
          }`}
        >
          {weekdayDate(n.sessionDate)}
        </button>
      ))}
    </div>
  )
}
