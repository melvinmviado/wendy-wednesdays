import { Handshake } from 'lucide-react'
import { PairRegistrationButton } from '@/components/pairs/PairRegistrationButton'
import { weekdayDate } from '@/utils/pairNights'

interface PairNightDockBarProps {
  sessionDate: string
  /** Opens the Fixed Pairing tab. Without it (already there, or registration not open) there is no button. */
  onOpenPairs?: () => void
}

/**
 * What the RSVP dock shows on a Fixed Pairing Night instead of I'm In: individual RSVPs are off
 * (the database refuses them). "Register a team" explains the group-chat sign-up and links to the tab. Same spacer and fixed
 * bar as the dock, so the page's last content is never hidden behind it.
 */
export function PairNightDockBar({ sessionDate, onOpenPairs }: PairNightDockBarProps) {
  return (
    <>
      <div aria-hidden="true" className="h-[calc(var(--spacing-dock)+env(safe-area-inset-bottom))]" />
      <section
        aria-label="Fixed Pairing Night"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="mx-auto flex h-dock max-w-3xl items-center gap-3 px-4 sm:px-6">
          <Handshake className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
          {/* Two short lines at most on a phone: the dock is a fixed 4rem tall. */}
          <p className="min-w-0 flex-1 text-sm leading-tight text-ink">
            <span className="font-semibold">{weekdayDate(sessionDate)} is a Fixed Pairing Night.</span>{' '}
            <span className="hidden text-ink-soft sm:inline">{onOpenPairs ? 'Play it as a team of two.' : 'No individual RSVPs this week.'}</span>
          </p>
          {onOpenPairs && (
            <PairRegistrationButton
              onOpenPairs={onOpenPairs}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand px-4 text-sm font-bold whitespace-nowrap text-brand-ink transition-colors hover:bg-brand-hover motion-safe:active:scale-[0.97]"
            />
          )}
        </div>
      </section>
    </>
  )
}
