import React, { useEffect, useRef } from 'react'
import { Calendar, CalendarClock, Clock, Save, TriangleAlert } from 'lucide-react'
import { zoneGenericName } from '../../lib/datetime'
import type { EventSettings, EventSettingsInput, EventSettingsResult } from '../../lib/eventSettings'
import { useEventSettingsForm } from '../../hooks/useEventSettingsForm'
import { Button } from '@/components/ui/Button'
import { Field, inputClass } from '@/components/ui/Field'
import { useConfirm } from '@/components/ui/useConfirm'
import { QUICK_FILL_RUN, waitlistedByCapacity } from '@/utils/eventSettingsForm'
import { formatSessionDate } from '@/utils/rsvpSchedule'
import { DateTimeField } from './DateTimeField'
import { SavedSettingsSummary } from './SavedSettingsSummary'

interface EventSettingsPanelProps {
  settings: EventSettings | null
  update: (input: EventSettingsInput) => Promise<EventSettingsResult<EventSettings>>
  toast: (kind: 'success' | 'error', message: string) => void
  /** Players confirmed for the coming run, to warn when a lower capacity waitlists some. */
  confirmed?: { sessionDate: string; count: number } | null
}

/** The RSVP / event schedule form. Rules live in utils/eventSettingsForm.ts; state in the hook. */
export const EventSettingsPanel: React.FC<EventSettingsPanelProps> = ({ settings, update, toast, confirmed = null }) => {
  const { confirm, dialog } = useConfirm()
  const confirmReplace = (body: string) => confirm({ title: 'Replace the saved run?', body, confirmLabel: 'Replace and save', tone: 'danger' })
  const f = useEventSettingsForm({ settings, update, toast, confirmReplace })
  const confirmRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (f.confirming) confirmRef.current?.focus()
  }, [f.confirming])

  const field = (name: 'open' | 'cutoff' | 'start' | 'end') => ({
    value: f.values[name],
    onChange: (v: string) => f.setField(name, v),
    onBlur: () => f.blur(name),
    error: f.errorFor(name),
    warning: f.warningFor(name),
    timeZone: f.timeZone,
  })
  const zone = zoneGenericName(f.timeZone)
  const waitlisted = waitlistedByCapacity(f.values, f.timeZone, confirmed)

  return (
    <div className="flex flex-col gap-6">
      <SavedSettingsSummary settings={settings} now={new Date()} />

      <form onSubmit={(e) => { e.preventDefault(); void f.submit() }} noValidate className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-4 sm:p-6">
        <p className="text-sm text-ink-soft">
          All times are <span className="font-semibold text-ink">{zone}</span> ({f.timeZone}), whatever time zone you are in.
          {!settings && ' Nothing is saved yet, so the form starts from the default schedule. Change what you need, then save.'}
        </p>

        <div role="group" aria-label="Quick fill" className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={f.fillRun}>
              <CalendarClock className="h-4 w-4" aria-hidden="true" /> Next Wednesday, {QUICK_FILL_RUN.label}
            </Button>
            <Button onClick={f.fillCutoff} disabled={!f.canFillCutoff}>
              <Clock className="h-4 w-4" aria-hidden="true" /> Cutoff 24h before start
            </Button>
          </div>
          <p className="text-xs text-muted">The default schedule (when nothing is saved) is 8:00 to 10:00 PM.</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <DateTimeField id="es-start" label="Event start" icon={Calendar} {...field('start')} />
          <DateTimeField id="es-end" label="Event end" icon={Calendar} {...field('end')} />
          <DateTimeField id="es-open" label="RSVP opens" icon={Clock} hint="Leave empty to open right away." clearable {...field('open')} />
          <DateTimeField id="es-cutoff" label="RSVP cutoff" icon={Clock} hint="RSVPs lock at this moment." {...field('cutoff')} />
          <Field
            label="Player capacity"
            error={f.errorFor('capacity')}
            hint={waitlisted > 0 && confirmed ? (
              <span className="text-warn">
                {confirmed.count} players are in for {formatSessionDate(confirmed.sessionDate)}. With {f.values.capacity} spots, the last {waitlisted} move to the waitlist.
              </span>
            ) : undefined}
          >
            <input
              id="es-capacity"
              type="number"
              inputMode="numeric"
              min={1}
              max={200}
              value={f.values.capacity}
              onChange={(e) => f.setField('capacity', e.target.value)}
              onBlur={() => f.blur('capacity')}
              className={inputClass}
            />
          </Field>
        </div>

        <p role="status" aria-live="polite" className={f.submitted && f.errorCount > 0 ? 'text-sm font-semibold text-brand-hover' : 'sr-only'}>
          {f.submitted && f.errorCount > 0 ? `${f.errorCount} ${f.errorCount === 1 ? 'field needs' : 'fields need'} attention.` : ''}
        </p>

        {f.confirming && (
          <div role="alert" className="flex flex-col gap-3 rounded-lg border border-warn/50 bg-warn/10 p-4 text-sm text-ink">
            <p className="flex items-start gap-2 font-semibold">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
              RSVPs are open right now. Saving this will close them immediately.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button ref={confirmRef} variant="danger" onClick={() => void f.confirmSave()}>Close RSVPs now</Button>
              <Button onClick={f.cancelConfirm}>Go back</Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button onClick={f.reset} disabled={!f.dirty || f.saving}>Discard changes</Button>
          <Button type="submit" variant="primary" busy={f.saving} disabled={!f.dirty || f.confirming}>
            {!f.saving && <Save className="h-4 w-4" aria-hidden="true" />}
            {f.saving ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </form>
      {dialog}
    </div>
  )
}
