import { useId } from 'react'
import { Calendar, Clock, Loader2, Save } from 'lucide-react'
import { btnBrand, btnQuiet } from '@/components/appStyles'
import { zoneGenericName } from '@/lib/datetime'
import { usePairNightForm } from '@/hooks/usePairNightForm'
import type { NightFormat, PairNight, PairNightInput, PairResult } from '@/types/pairs'
import { NIGHT_CAPACITY_MAX } from '@/utils/pairNightsForm'
import { weekdayDate } from '@/utils/pairNights'
import { DateTimeField } from './DateTimeField'

interface PairNightFormProps {
  /** The night to edit, or null to add one. */
  night: PairNight | null
  takenDates: string[]
  now: Date
  save: (input: PairNightInput, isNew: boolean) => Promise<PairResult<void>>
  toast: (kind: 'success' | 'error', message: string) => void
  /** Called after a save, and by Cancel: the parent closes the form. */
  onDone: () => void
}

const input =
  'min-h-11 w-full rounded-lg border bg-ground px-3 py-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hover'

/** One night's settings: times, format, capacity, and whether it awards season points. */
export function PairNightForm({ night, takenDates, now, save, toast, onDone }: PairNightFormProps) {
  const f = usePairNightForm({ night, takenDates, now, save, toast, onSaved: onDone })
  const uid = useId()
  const id = (name: string) => `${uid}-${name}`
  const field = (name: 'start' | 'end' | 'open' | 'cutoff') => ({
    id: id(name),
    value: f.values[name],
    onChange: (v: string) => f.set(name, v),
    onBlur: () => f.blur(name),
    error: f.errorFor(name),
    warning: f.warningFor(name),
  })
  const pairs = f.values.format === 'fixed_pairs'
  const capError = f.errorFor('capacity')
  const formatError = f.errorFor('format')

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
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <DateTimeField label="Starts" icon={Calendar} {...field('start')} />
        <DateTimeField label="Ends" icon={Calendar} {...field('end')} />
        <DateTimeField label="Registration opens" icon={Clock} hint="Leave empty to open right away." {...field('open')} />
        <DateTimeField label="Registration closes" icon={Clock} {...field('cutoff')} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor={id('format')} className="text-sm font-semibold text-ink">Format</label>
          <select
            id={id('format')}
            value={f.values.format}
            onChange={(e) => {
              f.set('format', e.target.value as NightFormat)
              f.blur('format')
            }}
            aria-invalid={formatError ? true : undefined}
            aria-describedby={id('format-msg')}
            className={`${input} ${formatError ? 'border-brand' : 'border-line'}`}
          >
            <option value="fixed_pairs">Fixed pairs (teams of two)</option>
            <option value="individual">Individual RSVPs</option>
          </select>
          <div id={id('format-msg')} aria-live="polite">
            {formatError && <p className="text-sm text-brand-hover">{formatError}</p>}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={id('capacity')} className="text-sm font-semibold text-ink">
            Capacity ({pairs ? 'teams' : 'players'})
          </label>
          <input
            id={id('capacity')}
            type="number"
            inputMode="numeric"
            min={1}
            max={NIGHT_CAPACITY_MAX}
            value={f.values.capacity}
            onChange={(e) => f.set('capacity', e.target.value)}
            onBlur={() => f.blur('capacity')}
            aria-invalid={capError ? true : undefined}
            aria-describedby={id('capacity-msg')}
            className={`${input} ${capError ? 'border-brand' : 'border-line'}`}
          />
          <div id={id('capacity-msg')} aria-live="polite">
            {capError ? (
              <p className="text-sm text-brand-hover">{capError}</p>
            ) : (
              pairs && <p className="text-xs text-muted">{Number(f.values.capacity) * 2 || 0} players.</p>
            )}
          </div>
        </div>
      </div>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
        <input type="checkbox" checked={f.values.counts} onChange={(e) => f.set('counts', e.target.checked)} className="h-5 w-5 accent-brand" />
        Awards season points
      </label>
      {!pairs && (
        <p className="text-sm text-ink-soft">
          On an individual night, RSVPs follow the Event settings above. Here, only "Awards season points" matters: it decides
          the holiday banner and the "don't record a week" notice.
        </p>
      )}
      {f.isNew && pairs && (
        <p className="text-sm text-ink-soft">Individual RSVPs already in for that Wednesday stay on the RSVP list. Remove them in Event.</p>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {f.submitted && f.errorCount > 0 ? `${f.errorCount} ${f.errorCount === 1 ? 'field needs' : 'fields need'} attention.` : ''}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={() => (f.isNew || !f.dirty ? onDone() : f.reset())} disabled={f.saving} className={btnQuiet}>
          {f.isNew || !f.dirty ? 'Cancel' : 'Discard changes'}
        </button>
        <button type="submit" disabled={!f.dirty || f.saving} className={btnBrand}>
          {f.saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
          {f.saving ? 'Saving…' : f.isNew ? 'Add night' : 'Save night'}
        </button>
      </div>
    </form>
  )
}
