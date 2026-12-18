import { CalendarClock } from 'lucide-react'
import { formatEventDateTime, formatEventRange } from '@/lib/datetime'
import type { PairNight } from '@/types/pairs'
import { registrationWindow, teamSpotsLeft } from '@/utils/pairNights'

interface PairNightHeaderProps {
  night: PairNight
  /** From the roster when loaded (fresher than the nights list). */
  teamCount: number
  /** From the roster when loaded. */
  capacity: number
  now: Date
}

/** The night's time slot, the one capacity readout ("4 / 12", spots left), and whether registration is open. */
export function PairNightHeader({ night, teamCount, capacity, now }: PairNightHeaderProps) {
  const left = teamSpotsLeft(capacity, teamCount)
  const full = left === 0
  const reg = registrationWindow(night, now)
  const at = (d: Date) => formatEventDateTime(d.toISOString(), night.timezone)
  const status =
    reg === 'not_open' && night.registrationOpenAt
      ? `Registration opens ${at(night.registrationOpenAt)}`
      : reg === 'open'
        ? `Registration closes ${at(night.registrationCutoffAt)}`
        : 'Registration closed'

  return (
    <header className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <div className="min-w-0">
        <h3 className="text-xl font-black text-ink">Fixed Pairing Night</h3>
        <p className="mt-1 flex items-center gap-2 text-ink-soft">
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
          {formatEventRange(night.eventStartAt.toISOString(), night.eventEndAt.toISOString(), night.timezone)}
        </p>
      </div>

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="text-muted">Teams registered</span>
          <span className="font-bold tabular-nums text-ink">
            {teamCount} / {capacity}
          </span>
        </div>
        <div
          role="meter"
          aria-label="Teams registered"
          aria-valuemin={0}
          aria-valuemax={capacity}
          aria-valuenow={Math.min(teamCount, capacity)}
          aria-valuetext={`${teamCount} of ${capacity} teams`}
          className="mt-1 h-2 overflow-hidden rounded-full bg-raised"
        >
          <div className={`h-full rounded-full ${full ? 'bg-gold' : 'bg-ok'}`} style={{ width: `${Math.min(100, (teamCount / capacity) * 100)}%` }} />
        </div>
        <p className={`mt-1 text-sm ${full ? 'font-bold text-gold' : 'text-ink-soft'}`}>
          {full ? 'Full: every team spot is taken' : `${left} team ${left === 1 ? 'spot' : 'spots'} left`}
        </p>
      </div>

      <p className="text-sm text-ink-soft">
        {status}.{night.countsForLeaderboard ? '' : ' No season points: standings stay as they are.'}
      </p>
    </header>
  )
}
