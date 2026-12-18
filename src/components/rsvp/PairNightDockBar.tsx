import { Handshake } from 'lucide-react'
import { PairRegistrationButton } from '@/components/pairs/PairRegistrationButton'
import { buttonClass } from '@/components/ui/Button'
import { weekdayDate } from '@/utils/pairNights'
import { DockRow, DockShell } from './DockShell'

interface PairNightDockBarProps {
  sessionDate: string
  /** Opens the Fixed Pairing tab. Without it (already there, or registration not open) there is no button. */
  onOpenPairs?: () => void
}

/**
 * What the RSVP dock shows on a Fixed Pairing Night instead of I'm in: individual RSVPs are off
 * (the database refuses them). "Register a team" explains the group-chat sign-up and links to the tab.
 * Same shell as the dock: spacer, fixed bar, and out of the way while the keyboard is up.
 */
export function PairNightDockBar({ sessionDate, onOpenPairs }: PairNightDockBarProps) {
  return (
    <DockShell label="Fixed Pairing Night">
      <DockRow>
        <Handshake className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
        {/* Two short lines at most on a phone: the dock is a fixed 4rem tall. */}
        <p className="min-w-0 flex-1 text-sm leading-tight text-ink">
          <span className="font-semibold">{weekdayDate(sessionDate)} is a Fixed Pairing Night.</span>{' '}
          {onOpenPairs ? (
            <span className="hidden text-ink-soft sm:inline">Play it as a team of two.</span>
          ) : (
            // No button on the right, so there is room on a phone too.
            <span className="text-ink-soft">No individual RSVPs this week.</span>
          )}
        </p>
        {onOpenPairs && (
          <PairRegistrationButton
            onOpenPairs={onOpenPairs}
            className={buttonClass({ variant: 'primary', className: 'shrink-0 rounded-full whitespace-nowrap font-bold' })}
          />
        )}
      </DockRow>
    </DockShell>
  )
}
