import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarPlus, Handshake, Loader2, Pencil } from 'lucide-react'
import { btnQuiet } from '@/components/appStyles'
import { formatEventRange } from '@/lib/datetime'
import type { usePairNightsAdmin } from '@/hooks/usePairNightsAdmin'
import type { PairNight } from '@/types/pairs'
import { weekdayDate } from '@/utils/pairNights'
import { PairNightForm } from './PairNightForm'

interface PairNightsPanelProps {
  admin: ReturnType<typeof usePairNightsAdmin>
  toast: (kind: 'success' | 'error', message: string) => void
}

const NEW = 'new'

/** One night, closed: date, time, format, teams, points. */
function NightSummary({ night, now, onEdit }: { night: PairNight; now: Date; onEdit: () => void }) {
  const over = now.getTime() >= night.eventEndAt.getTime()
  const pairs = night.format === 'fixed_pairs'
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">
          {weekdayDate(night.sessionDate)}
          {over && <span className="ml-2 rounded-full bg-raised px-2 py-0.5 text-xs font-semibold text-muted">Ended</span>}
        </p>
        <p className="text-sm text-ink-soft">
          {formatEventRange(night.eventStartAt.toISOString(), night.eventEndAt.toISOString(), night.timezone)}
        </p>
        <p className="text-sm text-ink-soft">
          {pairs ? `Fixed pairs • ${night.teamCount} / ${night.capacity} teams` : 'Individual RSVPs'} •{' '}
          {night.countsForLeaderboard ? 'Awards season points' : 'No season points'}
        </p>
      </div>
      <button type="button" onClick={onEdit} aria-label={`Edit ${weekdayDate(night.sessionDate)}`} className={btnQuiet}>
        <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
      </button>
    </div>
  )
}

/** Admin > Setup: the Wednesdays that differ from a regular night (Fixed Pairing Nights, no-points nights). */
export function PairNightsPanel({ admin, toast }: PairNightsPanelProps) {
  const [open, setOpen] = useState<string | null>(null) // a session date, NEW, or nothing
  const { nights, now, loading, error, save, refresh } = admin
  const takenDates = useMemo(() => nights.map((n) => n.sessionDate), [nights])
  const close = () => setOpen(null)

  return (
    <section aria-labelledby="pair-nights-heading" className="flex flex-col gap-3">
      <div>
        <h2 id="pair-nights-heading" className="flex items-center gap-2 text-lg font-bold text-ink">
          <Handshake className="h-5 w-5 text-gold" aria-hidden="true" /> Fixed Pairing Nights
        </h2>
        <p className="text-sm text-ink-soft">
          Wednesdays where players register as teams of two instead of RSVPing alone. A night with no row here is a regular
          night. Nights that ended more than 30 days ago aren't listed.
        </p>
      </div>

      {error?.code === 'UNAVAILABLE' ? (
        <p className="rounded-xl border border-line bg-surface p-4 text-sm text-ink-soft">
          Not set up on this database yet. Apply <code>20261213000000_fixed_pair_nights.sql</code> first.
        </p>
      ) : loading ? (
        <p role="status" className="flex items-center gap-2 text-ink-soft">
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> Loading the nights…
        </p>
      ) : (
        <>
          {error && (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-brand bg-brand-soft p-4 text-sm text-ink">
              <AlertTriangle className="h-5 w-5 shrink-0 text-brand-hover" aria-hidden="true" />
              <p className="min-w-0 flex-1">Couldn't load the nights. {error.message}</p>
              <button type="button" onClick={() => void refresh()} className="shrink-0 cursor-pointer font-bold underline">Try again</button>
            </div>
          )}
          {nights.length === 0 && !error && <p className="text-sm text-muted">No nights yet.</p>}
          <ul className="flex flex-col gap-3">
            {nights.map((n) => (
              <li key={n.sessionDate} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                {open === n.sessionDate ? (
                  <PairNightForm night={n} takenDates={takenDates} now={now} save={save} toast={toast} onDone={close} />
                ) : (
                  <NightSummary night={n} now={now} onEdit={() => setOpen(n.sessionDate)} />
                )}
              </li>
            ))}
          </ul>
          {open === NEW ? (
            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
              <h3 className="mb-3 font-bold text-ink">New night</h3>
              <PairNightForm night={null} takenDates={takenDates} now={now} save={save} toast={toast} onDone={close} />
            </div>
          ) : (
            <button type="button" onClick={() => setOpen(NEW)} className={`${btnQuiet} self-start`}>
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Add night
            </button>
          )}
        </>
      )}
    </section>
  )
}
