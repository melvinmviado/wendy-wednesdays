import React, { useId, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, inputClass } from '@/components/ui/Field'
import type { PlayerScore } from '../../types/leaderboard'
import type { RsvpIdentity } from '../../types/rsvp'
import { checkNewGuestName, cleanGuestName, GUEST_NAME_MAX, type GuestNameProblem } from '../../utils/guestName'

interface RsvpIdentityPickerProps {
  players: PlayerScore[]
  /** Players already on this week's list. They are shown but cannot be picked again. */
  takenIds: Set<string>
  /** Opens the confirmation step; nothing is sent until the person confirms there. */
  onPick: (identity: RsvpIdentity) => void
}

const row = 'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-left text-base text-ink hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50'

/**
 * "Who are you?": pick your name from the roster (by name, names starting with the search first),
 * or join as a guest. The list doesn't scroll on its own: the sheet is the one scroller, which
 * behaves better on a phone with the keyboard up. Shown until a name is remembered.
 */
export const RsvpIdentityPicker: React.FC<RsvpIdentityPickerProps> = ({ players, takenIds, onPick }) => {
  const [query, setQuery] = useState('')
  const [guest, setGuest] = useState('')
  const [problem, setProblem] = useState<GuestNameProblem | null>(null)
  const searchId = useId()

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const hits = players.filter((p) => !q || p.name.toLowerCase().includes(q))
    const starts = (name: string) => (q && name.toLowerCase().startsWith(q) ? 0 : 1)
    return [...hits].sort((a, b) => starts(a.name) - starts(b.name) || a.name.localeCompare(b.name))
  }, [players, query])

  const submitGuest = (e: React.FormEvent) => {
    e.preventDefault()
    if (!guest.trim()) return
    const found = checkNewGuestName(guest, players)
    setProblem(found)
    if (!found) onPick({ kind: 'guest', name: cleanGuestName(guest) })
  }
  const suggested = problem?.player
  const suggestedTaken = !!suggested && takenIds.has(suggested.id)

  return (
    <section aria-label="Who are you?" className="flex flex-col gap-3 border-b border-line p-4">
      <h3 className="text-sm font-bold text-ink">Who are you?</h3>
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">Search your name</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your name…" className={`${inputClass} pl-9`} />
      </div>
      <p aria-live="polite" className="sr-only">
        {query.trim() ? (matches.length === 0 ? 'No players match.' : `${matches.length} player${matches.length === 1 ? '' : 's'} match.`) : ''}
      </p>
      <ul>
        {matches.length === 0 && <li className="px-3 py-3 text-sm text-muted">No one by that name. Join as a guest below.</li>}
        {matches.map((p) => (
          <li key={p.id}>
            <button type="button" disabled={takenIds.has(p.id)} onClick={() => onPick({ kind: 'player', playerId: p.id, name: p.name })} className={row}>
              <span className="truncate">{p.name}</span>
              {takenIds.has(p.id) && <span className="shrink-0 text-xs text-muted">Already in</span>}
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={submitGuest} noValidate className="flex flex-col gap-2">
        <Field
          label="Not on the list? Join as a guest"
          error={problem && (suggestedTaken ? `${suggested.name} is already on this week's list.` : problem.message)}
        >
            <input
              value={guest}
              onChange={(e) => {
                setGuest(e.target.value)
                setProblem(null)
              }}
              onFocus={(e) => e.currentTarget.scrollIntoView?.({ block: 'center' })}
              maxLength={GUEST_NAME_MAX}
              placeholder="Your name"
              autoComplete="off"
              className={inputClass}
            />
        </Field>
        <div className="flex flex-wrap gap-2">
          {suggested && !suggestedTaken && (
            <Button variant="primary" className="font-bold" onClick={() => onPick({ kind: 'player', playerId: suggested.id, name: suggested.name })}>
              Yes, I'm {suggested.name}
            </Button>
          )}
          <Button type="submit" variant={suggested ? 'secondary' : 'primary'} disabled={!guest.trim() || !!problem} className="font-bold">
            Join
          </Button>
        </div>
      </form>
    </section>
  )
}
