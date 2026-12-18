import { useCallback, useMemo, useRef, useState } from 'react'
import { CalendarPlus, Handshake, Pencil } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { LoadingState } from '@/components/ui/LoadingState'
import { useConfirm } from '@/components/ui/useConfirm'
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
      <Button onClick={onEdit} aria-label={`Edit ${weekdayDate(night.sessionDate)}`}>
        <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
      </Button>
    </div>
  )
}

/** Admin > Setup: the Wednesdays that differ from a regular night (Fixed Pairing Nights, no-points nights). */
export function PairNightsPanel({ admin, toast }: PairNightsPanelProps) {
  const [open, setOpen] = useState<string | null>(null) // a session date, NEW, or nothing
  const dirty = useRef(false)
  const { confirm, dialog } = useConfirm()
  const { nights, now, loading, error, save, refresh } = admin
  const takenDates = useMemo(() => nights.map((n) => n.sessionDate), [nights])
  const onDirtyChange = useCallback((d: boolean) => { dirty.current = d }, [])
  const close = () => {
    dirty.current = false
    setOpen(null)
  }
  // Only one form is open at a time: opening another would throw away unsaved changes, so ask first.
  const openForm = async (next: string) => {
    if (open && open !== next && dirty.current) {
      const label = open === NEW ? 'the new night' : weekdayDate(open)
      const ok = await confirm({ title: 'Discard your changes?', body: `Your changes to ${label} aren't saved yet.`, confirmLabel: 'Discard changes', tone: 'danger' })
      if (!ok) return
    }
    dirty.current = false
    setOpen(next)
  }
  const form = (night: PairNight | null) => (
    <PairNightForm night={night} takenDates={takenDates} now={now} save={save} toast={toast} onDone={close} onDirtyChange={onDirtyChange} />
  )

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
        <Alert tone="info">Fixed Pairing Nights aren't available on this database yet.</Alert>
      ) : loading ? (
        <LoadingState label="Loading the nights…" />
      ) : (
        <>
          {error && <Alert tone="error" title="Couldn't load the nights." onRetry={() => void refresh()}>{error.message}</Alert>}
          {nights.length === 0 && !error && <p className="text-sm text-muted">No nights yet.</p>}
          <ul className="flex flex-col gap-3">
            {nights.map((n) => (
              <li key={n.sessionDate} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                {open === n.sessionDate ? form(n) : <NightSummary night={n} now={now} onEdit={() => void openForm(n.sessionDate)} />}
              </li>
            ))}
          </ul>
          {open === NEW ? (
            <div className="rounded-xl border border-line bg-surface p-4 sm:p-5">
              <h3 className="mb-3 font-bold text-ink">New night</h3>
              {form(null)}
            </div>
          ) : (
            <Button onClick={() => void openForm(NEW)} className="self-start">
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Add night
            </Button>
          )}
        </>
      )}
      {dialog}
    </section>
  )
}
