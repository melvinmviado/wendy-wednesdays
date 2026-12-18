import { useEffect, useRef, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { PairTeam } from '@/types/pairs'
import { getPartnerOptions } from '@/utils/pairNights'
import { PairPlayerPicker } from './PairPlayerPicker'

interface AdminAddPairTeamFormProps {
  players: { id: string; name: string; archivedAt?: string | null }[]
  teams: PairTeam[]
  full: boolean
  /** Any team change is in flight (the button is disabled). */
  busy: boolean
  /** An add is in flight (the button shows a spinner). */
  adding?: boolean
  /** Resolves true when the team was added. */
  onAdd: (player1Id: string, player2Id: string) => Promise<boolean>
}

/**
 * Admins type in every team from the group chat: two searchable pickers, then Add. Picking Player 1
 * moves on to Player 2, then to Add; after Add, focus goes back to Player 1 for the next team.
 */
export function AdminAddPairTeamForm({ players, teams, full, busy, adding = false, onAdd }: AdminAddPairTeamFormProps) {
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [round, setRound] = useState(0) // bumped after each add: fresh pickers, focus on Player 1
  const p1Ref = useRef<HTMLInputElement>(null)
  const p2Ref = useRef<HTMLInputElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const first = getPartnerOptions(players, teams, null)
  const second = getPartnerOptions(players, teams, p1 || null)
  const ready = (opts: typeof first, id: string) => opts.some((o) => o.id === id && !o.taken)
  const canAdd = !full && !busy && ready(first, p1) && ready(second, p2)

  useEffect(() => {
    if (round > 0) p1Ref.current?.focus()
  }, [round])
  // After a pick, focus moves on once the form has re-rendered (Add is only enabled then).
  const advance = useRef<'p2' | 'add' | null>(null)
  useEffect(() => {
    if (advance.current === 'p2' && p1) p2Ref.current?.focus()
    else if (advance.current === 'add' && p2) addRef.current?.focus()
    advance.current = null
  }, [p1, p2])

  // The picks as they are now, read after the add resolves (the admin may have moved on meanwhile)
  const picks = useRef({ p1, p2 })
  picks.current = { p1, p2 }
  const add = async () => {
    if (!canAdd) return
    const sent = { p1, p2 }
    // Fresh pickers only if they still hold the team that was sent, so picks made meanwhile stay
    if ((await onAdd(sent.p1, sent.p2)) && picks.current.p1 === sent.p1 && picks.current.p2 === sent.p2) {
      setP1('')
      setP2('')
      setRound((n) => n + 1)
    }
  }

  return (
    <form
      aria-label="Add a team"
      onSubmit={(e) => {
        e.preventDefault()
        void add()
      }}
      className="flex flex-col gap-3 border-b border-line p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <PairPlayerPicker
          key={`p1-${round}`}
          label="Player 1"
          options={first}
          value={p1}
          inputRef={p1Ref}
          disabled={full}
          onChange={(id) => {
            setP1(id)
            if (id && id === p2) setP2('')
          }}
          onPicked={() => { advance.current = 'p2' }}
        />
        <PairPlayerPicker
          key={`p2-${round}`}
          label="Player 2"
          options={second}
          value={p2}
          inputRef={p2Ref}
          disabled={full}
          onChange={setP2}
          onPicked={() => { advance.current = 'add' }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {full && <p className="mr-auto text-sm text-ink-soft">Every team spot is taken. Raise the capacity in Setup to add more.</p>}
        <Button ref={addRef} type="submit" variant="primary" disabled={!canAdd} busy={adding}>
          {!adding && <UserPlus className="h-4 w-4" aria-hidden="true" />}
          Add team
        </Button>
      </div>
    </form>
  )
}
