import React, { useId, useMemo, useRef, useState, type Ref } from 'react'
import { Check, Search } from 'lucide-react'
import { inputClass } from '@/components/ui/Field'
import type { PartnerOption } from '@/utils/pairNights'

interface PairPlayerPickerProps {
  label: string
  options: PartnerOption[]
  /** The picked player's id, or ''. */
  value: string
  onChange: (playerId: string) => void
  /** After a pick, e.g. to move focus to the next slot. */
  onPicked?: () => void
  disabled?: boolean
  inputRef?: Ref<HTMLInputElement>
}

const MAX_RESULTS = 8
const row =
  'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-base text-ink hover:bg-raised focus-visible:bg-raised disabled:cursor-not-allowed disabled:opacity-50'

/**
 * Type a few letters, tap the name (the AdminAddPlayerPicker pattern, for one slot). Enter picks
 * the only match; Arrow Down moves into the results. Players already on a team are listed, disabled.
 */
export function PairPlayerPicker({ label, options, value, onChange, onPicked, disabled, inputRef }: PairPlayerPickerProps) {
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  const id = useId()
  const picked = options.find((o) => o.id === value) ?? null
  const searching = query.trim() !== '' && query !== picked?.name
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.name.toLowerCase().includes(q)) : []
  }, [options, query])
  const open = matches.filter((o) => !o.taken)

  const pick = (o: PartnerOption) => {
    onChange(o.id)
    setQuery(o.name)
    onPicked?.()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])]
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      e.preventDefault()
      if (open.length === 1) pick(open[0])
      return
    }
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || items.length === 0) return
    e.preventDefault()
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') items[Math.min(i + 1, items.length - 1)].focus()
    else if (i > 0) items[i - 1].focus()
    else (document.getElementById(id) as HTMLInputElement | null)?.focus()
  }

  return (
    <div className="flex flex-col gap-1.5" onKeyDown={onKeyDown}>
      <label htmlFor={id} className="text-sm font-semibold text-ink-soft">{label}</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          type="search"
          autoComplete="off"
          value={query}
          disabled={disabled}
          placeholder="Type a name…"
          aria-describedby={`${id}-picked`}
          onChange={(e) => {
            setQuery(e.target.value)
            if (value) onChange('') // typing again starts a new pick
          }}
          className={`${inputClass} pl-9`}
        />
      </div>
      <p id={`${id}-picked`} className={picked ? 'flex items-center gap-1.5 text-sm font-semibold text-ink' : 'sr-only'}>
        {picked ? <><Check className="h-4 w-4 text-ok" aria-hidden="true" /> {picked.name}</> : 'Nobody picked yet.'}
      </p>
      {searching && (
        <ul ref={listRef} aria-label={`${label} matches`} className="max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-line bg-ground p-1">
          {matches.length === 0 ? (
            <li className="px-2 py-3 text-sm text-muted">No players match "{query.trim()}".</li>
          ) : (
            matches.slice(0, MAX_RESULTS).map((o) => (
              <li key={o.id}>
                <button type="button" disabled={disabled || o.taken} onClick={() => pick(o)} className={row}>
                  <span className="min-w-0 flex-1 truncate font-semibold">{o.taken ? `${o.name} (on a team)` : o.name}</span>
                </button>
              </li>
            ))
          )}
          {matches.length > MAX_RESULTS && <li className="px-2 py-1 text-xs text-muted">Keep typing to narrow it down.</li>}
        </ul>
      )}
    </div>
  )
}
