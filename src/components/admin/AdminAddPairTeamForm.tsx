import { useState } from 'react'
import { Loader2, UserPlus } from 'lucide-react'
import { btnBrand } from '@/components/appStyles'
import { PartnerSelect } from '@/components/pairs/PartnerSelect'
import type { PairTeam } from '@/types/pairs'
import { getPartnerOptions } from '@/utils/pairNights'

interface AdminAddPairTeamFormProps {
  players: { id: string; name: string; archivedAt?: string | null }[]
  teams: PairTeam[]
  full: boolean
  busy: boolean
  /** Resolves true when the team was added. */
  onAdd: (player1Id: string, player2Id: string) => Promise<boolean>
}

/** Admins add a team for any two active players, open or closed. Players on a team are disabled. */
export function AdminAddPairTeamForm({ players, teams, full, busy, onAdd }: AdminAddPairTeamFormProps) {
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const first = getPartnerOptions(players, teams, null)
  const second = getPartnerOptions(players, teams, p1 || null)
  const ready = (opts: typeof first, id: string) => opts.some((o) => o.id === id && !o.taken)
  const canAdd = !full && !busy && ready(first, p1) && ready(second, p2)

  const add = async () => {
    if (!canAdd) return
    if (await onAdd(p1, p2)) {
      setP1('')
      setP2('')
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
        <PartnerSelect
          label="Player 1"
          placeholder="Pick a player…"
          options={first}
          value={p1}
          disabled={busy || full}
          onChange={(id) => {
            setP1(id)
            if (id === p2) setP2('')
          }}
        />
        <PartnerSelect label="Player 2" placeholder="Pick a partner…" options={second} value={p2} disabled={busy || full} onChange={setP2} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {full && <p className="mr-auto text-sm text-ink-soft">Every team spot is taken. Raise the capacity in Setup to add more.</p>}
        <button type="submit" disabled={!canAdd} className={btnBrand}>
          {busy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
          Add team
        </button>
      </div>
    </form>
  )
}
