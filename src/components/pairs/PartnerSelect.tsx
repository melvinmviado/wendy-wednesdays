import { useId } from 'react'
import type { PartnerOption } from '@/utils/pairNights'

interface PartnerSelectProps {
  label: string
  options: PartnerOption[]
  value: string
  onChange: (playerId: string) => void
  disabled?: boolean
  /** The empty first option. */
  placeholder?: string
}

/** Roster players sorted by name. Anyone already on a team that night is shown but disabled. */
export function PartnerSelect({ label, options, value, onChange, disabled, placeholder = 'Pick a partner…' }: PartnerSelectProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink-soft">{label}</label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-11 rounded-lg border border-line bg-ground px-3 text-ink disabled:opacity-50"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.taken}>
            {o.taken ? `${o.name} (on a team)` : o.name}
          </option>
        ))}
      </select>
    </div>
  )
}
