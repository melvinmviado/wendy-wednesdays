import type { RefObject } from 'react'
import { Search, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { inputClass } from '@/components/ui/Field'

interface RosterSearchProps {
  value: string
  onChange: (value: string) => void
  /** Enter in the field: seat the only match, if there is exactly one. */
  onEnter: () => void
  onSelectAll: () => void
  selectAllDisabled: boolean
  inputRef: RefObject<HTMLInputElement | null>
}

/** Search the roster (with a clear button; Enter seats the only match) and Select All. */
export function RosterSearch({ value, onChange, onEnter, onSelectAll, selectAllDisabled, inputRef }: RosterSearchProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onEnter()
            } else if (e.key === 'Escape' && value) {
              e.preventDefault()
              onChange('')
            }
          }}
          placeholder="Search roster..."
          aria-label="Search roster"
          enterKeyHint="done"
          autoComplete="off"
          className={`${inputClass} pl-10 ${value ? 'pr-12' : ''} [&::-webkit-search-cancel-button]:hidden`}
        />
        {value && (
          <IconButton
            label="Clear search"
            icon={X}
            className="absolute right-0 top-1/2 -translate-y-1/2"
            onClick={() => {
              onChange('')
              inputRef.current?.focus()
            }}
          />
        )}
      </div>
      <Button onClick={onSelectAll} disabled={selectAllDisabled} className="shrink-0" title="Seat everyone on the roster, in roster order">
        <Users className="h-4 w-4" aria-hidden="true" />
        Select All
      </Button>
    </div>
  )
}
