import { Calendar, Clock } from 'lucide-react'
import { Field, inputClass } from '@/components/ui/Field'
import type { usePairNightForm } from '@/hooks/usePairNightForm'
import { NIGHT_CAPACITY_MAX } from '@/utils/pairNightsForm'
import { DateTimeField } from './DateTimeField'

/** A night's times and capacity: the part of the form that only matters on a Fixed Pairing Night. */
export function PairNightFields({ f, idFor }: { f: ReturnType<typeof usePairNightForm>; idFor: (name: string) => string }) {
  const field = (name: 'start' | 'end' | 'open' | 'cutoff') => ({
    id: idFor(name),
    value: f.values[name],
    onChange: (v: string) => f.set(name, v),
    onBlur: () => f.blur(name),
    error: f.errorFor(name),
    warning: f.warningFor(name),
    timeZone: f.timeZone,
  })
  const pairs = f.values.format === 'fixed_pairs'
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <DateTimeField
        label="Starts"
        icon={Calendar}
        hint={f.isNew ? 'Moving it to another Wednesday moves the other times with it.' : undefined}
        {...field('start')}
      />
      <DateTimeField label="Ends" icon={Calendar} {...field('end')} />
      <DateTimeField label="Registration opens" icon={Clock} hint="Leave empty to open right away." clearable {...field('open')} />
      <DateTimeField label="Registration closes" icon={Clock} {...field('cutoff')} />
      <Field
        label={`Capacity (${pairs ? 'teams' : 'players'})`}
        error={f.errorFor('capacity')}
        hint={pairs ? `${Number(f.values.capacity) * 2 || 0} players.` : undefined}
      >
        <input
          id={idFor('capacity')}
          type="number"
          inputMode="numeric"
          min={1}
          max={NIGHT_CAPACITY_MAX}
          value={f.values.capacity}
          onChange={(e) => f.set('capacity', e.target.value)}
          onBlur={() => f.blur('capacity')}
          className={inputClass}
        />
      </Field>
    </div>
  )
}
