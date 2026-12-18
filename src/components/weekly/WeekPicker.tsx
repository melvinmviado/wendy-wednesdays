import { Check } from 'lucide-react'
import { Field, inputClass } from '@/components/ui/Field'
import { formatPlayedOn, SEASON_WEEKS, type RecordedWeeks } from '@/utils/weekEntryHelpers'

interface WeekPickerProps {
  selectedWeek: number
  recorded: RecordedWeeks
  /** The recorded-weeks check failed: the ticks can't be trusted. */
  recordedFailed?: boolean
  disabled: boolean
  onSelect: (week: number) => void
  /** "Played on" date field; hidden when it can't be saved (demo mode). */
  playedOn?: { value: string; onChange: (value: string) => void }
}

const plural = (n: number) => `${n} ${n === 1 ? 'player' : 'players'}`

/** Week pills that show which weeks already have results, the active week's status, and its date. */
export function WeekPicker({ selectedWeek, recorded, recordedFailed = false, disabled, onSelect, playedOn }: WeekPickerProps) {
  const active = recorded.get(selectedWeek)
  const activeDate = formatPlayedOn(active?.playedOn)
  const status = active?.count
    ? `saved, ${plural(active.count)}${activeDate ? ` · ${activeDate}` : ''}`
    : recordedFailed
    ? "couldn't check which weeks are saved"
    : 'not recorded yet'

  return (
    <section className="flex flex-col gap-3" aria-labelledby="week-label">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="week-label" className="text-base font-semibold text-ink-soft">
          Week
        </h3>
        <p className="text-sm text-ink-soft">
          <strong className="text-ink">Week {selectedWeek}</strong> · {status}
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2 @3xl:grid-cols-8">
        {SEASON_WEEKS.map((week) => {
          const isSelected = selectedWeek === week
          const rec = recorded.get(week)
          const count = rec?.count ?? 0
          const date = formatPlayedOn(rec?.playedOn)
          return (
            <button
              key={week}
              type="button"
              aria-pressed={isSelected}
              disabled={disabled}
              onClick={() => onSelect(week)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-lg border px-1 py-2 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected ? 'border-brand bg-brand text-brand-ink' : 'border-line bg-surface text-ink-soft hover:bg-raised hover:text-ink'
              }`}
            >
              <span className="text-base font-bold">Week {week}</span>
              {count > 0 ? (
                <span className="flex items-center gap-0.5 text-xs font-semibold tabular-nums" aria-hidden="true">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {count}
                  {date && <span className="ml-1 font-normal">{date}</span>}
                </span>
              ) : (
                <span className="text-xs" aria-hidden="true">
                  –
                </span>
              )}
              <span className="sr-only">{count > 0 ? `, recorded: ${plural(count)}${date ? `, played ${date}` : ''}` : ', not recorded'}</span>
            </button>
          )
        })}
      </div>
      {playedOn && (
        <Field label={`Week ${selectedWeek} played on`} hint="Saved with the results. Leave it blank to keep the date as it is." className="@xl:max-w-xs">
          <input type="date" className={inputClass} value={playedOn.value} onChange={(e) => playedOn.onChange(e.target.value)} />
        </Field>
      )}
    </section>
  )
}
