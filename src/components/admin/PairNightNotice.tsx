import { Handshake } from 'lucide-react'
import type { PairNight } from '@/types/pairs'
import { listDates } from '@/utils/pairNights'

/** Above result entry: these nights award no season points, so no week should be recorded for them. */
export function PairNightNotice({ nights }: { nights: PairNight[] }) {
  if (nights.length === 0) return null
  const dates = listDates(nights.map((n) => n.sessionDate))
  const pairs = nights.every((n) => n.format === 'fixed_pairs')
  return (
    <div role="note" className="flex items-start gap-3 rounded-xl border border-gold/60 bg-surface p-4 text-sm text-ink">
      <Handshake className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <strong>{dates}</strong> {nights.length === 1 ? 'is a' : 'are'} {pairs ? 'Fixed Pairing' : 'no-points'}{' '}
        {nights.length === 1 ? 'Night' : 'Nights'}. Don't record a season week for {nights.length === 1 ? 'it' : 'them'}.
      </p>
    </div>
  )
}
