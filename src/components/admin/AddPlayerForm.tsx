import React, { useRef, useState } from 'react'
import { UserPlus } from 'lucide-react'
import type { PlayerScore, Result } from '../../types/leaderboard'
import { MAX_PLAYER_NAME_LENGTH, validatePlayerName } from '../../utils/playerName'
import { Button } from '@/components/ui/Button'
import { Field, inputClass } from '@/components/ui/Field'
import { ArchivedNamesakePrompt } from './ArchivedNamesakePrompt'
import { findNamesake, findNamesakes, tidyPlayerName } from './playerNameMatch'

interface AddPlayerFormProps {
  onAdd: (name: string) => Promise<Result<PlayerScore>>
  /** For the same checks as Rename: blank, length, and an active player with that name. */
  activePlayers: PlayerScore[]
  /** An archived namesake is offered for restore instead of creating a duplicate. */
  archivedPlayers: PlayerScore[]
  onRestore: (player: PlayerScore) => Promise<boolean>
  /** The archived list couldn't be loaded, so an archived namesake can't be ruled out. */
  archivedUnknown?: boolean
}

/**
 * Inline "Add player" form. Checks the name like Rename does before any round trip, and when an
 * archived player already has it, asks "Restore them?" (Restore / Add anyway). Server errors show under the field.
 */
export const AddPlayerForm: React.FC<AddPlayerFormProps> = ({ onAdd, activePlayers, archivedPlayers, onRestore, archivedUnknown = false }) => {
  const [name, setName] = useState('')
  // The name the admin was warned about while the archived list was unknown: a second Add creates it
  const warnedUnknown = useRef<string | null>(null)
  const [namesakeCount, setNamesakeCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [namesake, setNamesake] = useState<PlayerScore | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const create = async (clean: string) => {
    setBusy(true)
    setError(null)
    setNamesake(null)
    const res = await onAdd(clean)
    setBusy(false)
    if (res.ok) setName('')
    else setError(res.error.message)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const clean = tidyPlayerName(name)
    const active = findNamesake(clean, activePlayers)
    const problem = validatePlayerName(clean, activePlayers, '') ?? (active ? `A player named "${active.name}" already exists.` : null)
    if (problem) {
      setError(problem)
      inputRef.current?.focus() // the error is its description, so it is read out
      return
    }
    const archived = findNamesakes(clean, archivedPlayers)
    if (archived.length > 0) {
      setNamesakeCount(archived.length)
      return setNamesake(archived[0])
    }
    if (archivedUnknown && warnedUnknown.current !== clean) {
      warnedUnknown.current = clean
      setError("Couldn't check the archived players, so this may add a duplicate of one. Press Add again to add anyway.")
      inputRef.current?.focus()
      return
    }
    warnedUnknown.current = null
    await create(clean)
  }

  const restore = async (player: PlayerScore) => {
    setBusy(true)
    const ok = await onRestore(player) // the hook toasts the outcome
    setBusy(false)
    setNamesake(null)
    if (ok) setName('')
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <Field label="Player name" error={error} className="flex-1">
          <input
            id="new-player-name"
            ref={inputRef}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
              setNamesake(null)
            }}
            placeholder="e.g. Jordan Hayes"
            maxLength={MAX_PLAYER_NAME_LENGTH + 10}
            autoComplete="off"
            autoCapitalize="words"
            className={inputClass}
          />
        </Field>
        <Button type="submit" variant="primary" busy={busy && !namesake} disabled={busy} className="shrink-0 sm:mt-[26px]">
          {!(busy && !namesake) && <UserPlus className="h-4 w-4" aria-hidden="true" />}
          Add
        </Button>
      </div>
      {namesake && (
        <ArchivedNamesakePrompt
          player={namesake}
          count={namesakeCount}
          busy={busy}
          onRestore={() => void restore(namesake)}
          onAddAnyway={() => void create(tidyPlayerName(name))}
          onCancel={() => setNamesake(null)}
        />
      )}
    </form>
  )
}
