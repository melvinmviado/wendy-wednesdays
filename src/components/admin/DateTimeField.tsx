import React from 'react'
import { AlertCircle, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { inputClass } from '@/components/ui/Field'
import { IconButton } from '@/components/ui/IconButton'
import { describeLocalDateTime } from '@/utils/eventSettingsForm'

interface DateTimeFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  icon: LucideIcon
  error?: string
  warning?: string
  hint?: string
  /** The zone the value is read in: shows "Wed, Dec 23 · 8:00 PM Toronto" under the field. */
  timeZone?: string
  /** Adds a Clear button while there is a value (iOS Safari has no reliable way to empty the input). */
  clearable?: boolean
}

/** A labelled date + time input. Messages sit in a live region so a screen reader hears them appear. */
export const DateTimeField: React.FC<DateTimeFieldProps> = ({ id, label, value, onChange, onBlur, icon: Icon, error, warning, hint, timeZone, clearable }) => {
  const preview = timeZone ? describeLocalDateTime(value, timeZone) : null
  const describedBy = [hint && `${id}-hint`, preview && `${id}-preview`, `${id}-msg`].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      <div className="flex items-center gap-1">
        <div className="relative min-w-0 flex-1">
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id={id}
            type="datetime-local"
            step={60}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`${inputClass} py-2 pl-9 [color-scheme:dark]`}
          />
        </div>
        {clearable && value && <IconButton label={`Clear ${label.toLowerCase()}`} icon={X} onClick={() => onChange('')} />}
      </div>
      {preview && <p id={`${id}-preview`} className="text-xs font-semibold text-ink-soft">{preview}</p>}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      <div id={`${id}-msg`} aria-live="polite">
        {error && (
          <p className="flex items-start gap-1.5 text-sm text-brand-hover">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {error}
          </p>
        )}
        {!error && warning && (
          <p className="flex items-start gap-1.5 text-sm text-warn">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {warning}
          </p>
        )}
      </div>
    </div>
  )
}
