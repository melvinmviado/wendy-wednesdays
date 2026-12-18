import { Handshake } from 'lucide-react'
import { btnBrand } from '@/components/appStyles'
import { PairRegistrationButton } from '@/components/pairs/PairRegistrationButton'
import { listDates, shortDate, type HolidayBreak } from '@/utils/pairNights'

interface HolidayBreakBannerProps {
  holidayBreak: HolidayBreak
  /** Opens the Fixed Pairing tab. Without it there is no "Register a team" button. */
  onOpenPairs?: () => void
}

/** "Holiday break": which nights are Fixed Pairing Nights, that they award no points, and when play resumes. */
export function HolidayBreakBanner({ holidayBreak, onOpenPairs }: HolidayBreakBannerProps) {
  const { dates, resumesOn, allFixedPairs } = holidayBreak
  const one = dates.length === 1
  const what = allFixedPairs
    ? one ? 'is a Fixed Pairing Night' : 'are Fixed Pairing Nights'
    : one ? 'is a no-points night' : 'are no-points nights'
  return (
    <aside aria-label="Holiday break" className="flex flex-col gap-3 rounded-2xl border border-gold/60 bg-surface p-5 sm:flex-row sm:items-center">
      <Handshake className="h-6 w-6 shrink-0 text-gold" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-ink-soft">
        <strong className="text-ink">Holiday break:</strong> {listDates(dates)} {what}.
        No season points. Regular play resumes {shortDate(resumesOn)}.
      </p>
      {onOpenPairs && (
        <PairRegistrationButton onOpenPairs={onOpenPairs} className={`${btnBrand} self-start sm:self-auto`} />
      )}
    </aside>
  )
}
