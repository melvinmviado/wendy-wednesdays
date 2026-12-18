import { Handshake } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import { PairRegistrationButton } from '@/components/pairs/PairRegistrationButton'
import { listDates, shortDate, type HolidayBreak } from '@/utils/pairNights'

interface HolidayBreakBannerProps {
  holidayBreak: HolidayBreak
  /** Opens the Fixed Pairing tab. Without it there is no "Register a team" button. */
  onOpenPairs?: () => void
}

/**
 * "Holiday break": which nights are Fixed Pairing Nights, that they award no points, and when play
 * resumes. One compact line with its button on phones, so the standings stay above the fold.
 */
export function HolidayBreakBanner({ holidayBreak, onOpenPairs }: HolidayBreakBannerProps) {
  const { dates, resumesOn, allFixedPairs } = holidayBreak
  const one = dates.length === 1
  const what = allFixedPairs
    ? one ? 'is a Fixed Pairing Night' : 'are Fixed Pairing Nights'
    : one ? 'is a no-points night' : 'are no-points nights'
  return (
    <aside aria-label="Holiday break" className="flex items-center gap-3 rounded-xl border border-gold/60 bg-surface px-3 py-2 sm:px-4 sm:py-3">
      <Handshake className="hidden h-5 w-5 shrink-0 text-gold sm:block" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm text-ink-soft">
        <strong className="text-ink">Holiday break:</strong> {listDates(dates)} {what}.
        No season points. Regular play resumes {shortDate(resumesOn)}.
      </p>
      {onOpenPairs && (
        <PairRegistrationButton onOpenPairs={onOpenPairs} className={buttonClass({ variant: 'primary', className: 'shrink-0 px-3' })} />
      )}
    </aside>
  )
}
