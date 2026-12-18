import React from 'react'
import { LayoutGrid, X } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { formatSessionDate } from '../../utils/rsvpSchedule'
import { spotsLeftText } from '../../utils/rsvpDockView'

interface WhosPlayingHeaderProps {
  titleId: string
  live: boolean
  sessionDate: string | null
  inCount: number
  capacity: number
  courtsHref?: string | null
  onClose: () => void
}

/** Short phones (an iPhone SE is 667 px tall) get a tighter header so the list stays in view. */
export const SHORT_SCREEN = '[@media(max-height:740px)]'

/** The sheet's title, "Wed, Nov 25 • 18 of 24 going • 6 spots left", the Courts link, and Close (44 px). */
export const WhosPlayingHeader: React.FC<WhosPlayingHeaderProps> = ({ titleId, live, sessionDate, inCount, capacity, courtsHref, onClose }) => (
  <header className={`flex items-center gap-3 border-b border-line p-4 ${SHORT_SCREEN}:py-2`}>
    <div className="min-w-0 flex-1">
      <h2 id={titleId} className="text-lg font-black text-ink">{live ? "Tonight's Roster" : "Who's Playing"}</h2>
      {sessionDate && (
        <p className="text-sm text-ink-soft">
          {formatSessionDate(sessionDate)} • {inCount} of {capacity} going • <span className="font-semibold text-ink">{spotsLeftText(inCount, capacity)}</span>
        </p>
      )}
      {courtsHref && (
        <a href={courtsHref} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ink underline underline-offset-2 hover:text-brand-hover">
          <LayoutGrid className="h-4 w-4" aria-hidden="true" /> Courts are posted: see the courts
        </a>
      )}
    </div>
    <IconButton label="Close" icon={X} onClick={onClose} />
  </header>
)
