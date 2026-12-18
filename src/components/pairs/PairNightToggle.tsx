import type { useTabs } from '@/components/ui/Tabs'
import type { PairNight } from '@/types/pairs'
import { weekdayDate } from '@/utils/pairNights'

interface PairNightToggleProps {
  nights: PairNight[]
  selected: string | null
  onSelect: (sessionDate: string) => void
  /**
   * From useTabs in the parent, whose tabpanel holds the night: the pills become real tabs (arrow
   * keys, Home, End). Without it they are aria-pressed buttons in a labelled group.
   */
  tabs?: Pick<ReturnType<typeof useTabs<string>>, 'listProps' | 'getTabProps'>
}

const pill = (on: boolean) =>
  `shrink-0 min-h-11 px-4 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
    on ? 'bg-brand text-brand-ink border-brand' : 'bg-surface text-ink-soft border-line hover:text-ink hover:bg-raised'
  }`

/** One pill per Fixed Pairing Night, in the Results week-picker style. Hidden when there is only one. */
export function PairNightToggle({ nights, selected, onSelect, tabs }: PairNightToggleProps) {
  if (nights.length < 2) return null
  return (
    <div
      {...(tabs ? tabs.listProps : { role: 'group' })}
      aria-label="Select night"
      className="flex gap-2 overflow-x-auto overscroll-x-contain pb-2 -mx-4 px-4 sm:mx-0 sm:px-0"
    >
      {nights.map((n) =>
        tabs ? (
          <button key={n.sessionDate} {...tabs.getTabProps(n.sessionDate)} className={pill(selected === n.sessionDate)}>
            {weekdayDate(n.sessionDate)}
          </button>
        ) : (
          <button
            key={n.sessionDate}
            type="button"
            aria-pressed={selected === n.sessionDate}
            onClick={() => onSelect(n.sessionDate)}
            className={pill(selected === n.sessionDate)}
          >
            {weekdayDate(n.sessionDate)}
          </button>
        ),
      )}
    </div>
  )
}
