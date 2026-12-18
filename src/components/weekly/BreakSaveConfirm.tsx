import { ModalShell, modalBtnPrimary, modalBtnQuiet } from '@/components/admin/ModalShell'
import type { PairNight } from '@/types/pairs'
import { listDates } from '@/utils/pairNights'

interface BreakSaveConfirmProps {
  /** The non-counting nights near today (`getNonCountingNightsNear`). */
  nights: PairNight[]
  weekNumber: number
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Asked before saving a season week while a no-points night is current: results from a Fixed
 * Pairing Night shouldn't reach the leaderboard, but a regular week can still be fixed up here.
 */
export function BreakSaveConfirm({ nights, weekNumber, onCancel, onConfirm }: BreakSaveConfirmProps) {
  const dates = listDates(nights.map((n) => n.sessionDate))
  const one = nights.length === 1
  const kind = nights.every((n) => n.format === 'fixed_pairs') ? 'Fixed Pairing' : 'no-points'
  return (
    <ModalShell title={`Save Week ${weekNumber} during the break?`} onClose={onCancel}>
      <p className="mt-3 text-sm text-ink-soft">
        <strong className="text-ink">{dates}</strong> {one ? 'is a' : 'are'} {kind} {one ? 'Night' : 'Nights'} and{' '}
        {one ? 'awards' : 'award'} no season points. Only save if these are results from a regular week.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={modalBtnQuiet}>
          Don't save
        </button>
        <button type="button" onClick={onConfirm} className={modalBtnPrimary}>
          Save Week {weekNumber}
        </button>
      </div>
    </ModalShell>
  )
}
