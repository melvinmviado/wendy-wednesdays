import { useEffect, useId } from 'react'
import { Save } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, selectClass } from '@/components/ui/Field'
import { zoneGenericName } from '@/lib/datetime'
import { usePairNightForm } from '@/hooks/usePairNightForm'
import type { NightFormat, PairNight, PairNightInput, PairResult } from '@/types/pairs'
import { weekdayDate } from '@/utils/pairNights'
import { PairNightFields } from './PairNightFields'

interface PairNightFormProps {
  /** The night to edit, or null to add one. */
  night: PairNight | null
  takenDates: string[]
  now: Date
  save: (input: PairNightInput, isNew: boolean) => Promise<PairResult<void>>
  toast: (kind: 'success' | 'error', message: string) => void
  /** Called after a save, and by Cancel: the parent closes the form. */
  onDone: () => void
  /** Tells the parent whether the form holds unsaved changes (so it can ask before replacing it). */
  onDirtyChange?: (dirty: boolean) => void
}

/** One night's settings: format, whether it awards season points, and (for Fixed Pairing) times and capacity. */
export function PairNightForm({ night, takenDates, now, save, toast, onDone, onDirtyChange }: PairNightFormProps) {
  const f = usePairNightForm({ night, takenDates, now, save, toast, onSaved: onDone })
  const uid = useId()
  const id = (name: string) => `${uid}-${name}`
  const pairs = f.values.format === 'fixed_pairs'
  // A new form counts as changed only once it differs from its starting values.
  const changed = f.isNew ? f.touchedAny : f.dirty
  useEffect(() => onDirtyChange?.(changed), [changed, onDirtyChange])
  const newDate = f.isNew && /^\d{4}-\d{2}-\d{2}/.test(f.values.start) ? f.values.start.slice(0, 10) : null

  return (
    <form
      aria-label={night ? `Night of ${weekdayDate(night.sessionDate)}` : 'Add a night'}
      onSubmit={(e) => {
        e.preventDefault()
        void f.submit()
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-ink-soft">
        Times are <span className="font-semibold text-ink">{zoneGenericName(f.timeZone)}</span> ({f.timeZone}).
        {night ? ' The date stays the same: add a new night for another Wednesday.' : ' The night is the Wednesday it starts on.'}
        {newDate && <span className="font-semibold text-ink"> This night: {weekdayDate(newDate)}.</span>}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Format" error={f.errorFor('format')}>
          <select
            id={id('format')}
            value={f.values.format}
            onChange={(e) => {
              f.set('format', e.target.value as NightFormat)
              f.blur('format')
            }}
            className={selectClass}
          >
            <option value="fixed_pairs">Fixed pairs (teams of two)</option>
            <option value="individual">Individual RSVPs</option>
          </select>
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm text-ink">
          <input type="checkbox" checked={f.values.counts} onChange={(e) => f.set('counts', e.target.checked)} className="h-5 w-5 accent-brand" />
          Awards season points
        </label>
      </div>

      {pairs ? (
        <PairNightFields f={f} idFor={id} />
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            On an individual night, RSVPs follow the Event &amp; RSVP schedule above. Here, only "Awards season points" matters: it
            decides the holiday banner and the "don't record a week" notice.
          </p>
          <details open={f.submitted && f.errorCount > 0 ? true : undefined} className="rounded-lg border border-line p-3">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-ink-soft">Times and capacity (not used on individual nights)</summary>
            <div className="mt-3">
              <PairNightFields f={f} idFor={id} />
            </div>
          </details>
        </>
      )}
      {f.isNew && pairs && (
        <p className="text-sm text-ink-soft">Individual RSVPs already in for that Wednesday stay on the RSVP list. Remove them in Event.</p>
      )}

      <p role="status" aria-live="polite" className={f.submitted && f.errorCount > 0 ? 'text-sm font-semibold text-brand-hover' : 'sr-only'}>
        {f.submitted && f.errorCount > 0 ? `${f.errorCount} ${f.errorCount === 1 ? 'field needs' : 'fields need'} attention.` : ''}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button onClick={() => (f.isNew || !f.dirty ? onDone() : f.reset())} disabled={f.saving}>
          {f.isNew || !f.dirty ? 'Cancel' : 'Discard changes'}
        </Button>
        <Button type="submit" variant="primary" busy={f.saving} disabled={!f.dirty}>
          {!f.saving && <Save className="h-4 w-4" aria-hidden="true" />}
          {f.saving ? 'Saving…' : f.isNew ? 'Add night' : 'Save night'}
        </Button>
      </div>
    </form>
  )
}
