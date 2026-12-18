import { useState } from 'react'

interface PointsInputProps {
  value: number
  label: string
  onChange: (points: number) => void
}

/**
 * The team's points as a number the admin can type. Keeps its own text while typing (so the field
 * can be empty for a moment) and commits every whole number; on blur it shows the real value again.
 */
export function PointsInput({ value, label, onChange }: PointsInputProps) {
  const [text, setText] = useState<string | null>(null) // null = not editing, show the value
  return (
    <label className="flex items-baseline gap-1">
      <span className="sr-only">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        enterKeyHint="done"
        autoComplete="off"
        value={text ?? String(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const next = e.target.value.replace(/[^0-9]/g, '').slice(0, 3)
          setText(next)
          if (next !== '') onChange(Number(next))
        }}
        onBlur={() => setText(null)}
        className="h-11 w-12 rounded-md border border-line-strong bg-surface text-center text-base font-black text-ink tabular-nums"
      />
      <span className="text-sm font-semibold text-ink-soft" aria-hidden="true">
        pts
      </span>
    </label>
  )
}
