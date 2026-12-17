import { useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { btnBrand, btnQuiet } from '@/components/appStyles'
import { ModalShell, modalBtnDanger, modalBtnQuiet } from '@/components/admin/ModalShell'
import type { PairTeam } from '@/types/pairs'
import { teamName, type PartnerOption } from '@/utils/pairNights'
import { PartnerSelect } from './PartnerSelect'

interface RegisteredTeamCardProps {
  team: PairTeam
  /** The player looking at the card: the other member is "your partner". */
  meId: string | null
  options: PartnerOption[]
  /** False after registration closes: nothing can change. */
  editable: boolean
  busy: boolean
  error: string | null
  onChangePartner: (partnerId: string) => Promise<boolean>
  onWithdraw: () => Promise<boolean>
}

/** "Registered": the team, "2 spots confirmed", and Edit pairing / Withdraw team. */
export function RegisteredTeamCard(p: RegisteredTeamCardProps) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const partner = p.team.players.find((pl) => pl.playerId !== p.meId) ?? p.team.players[1]
  const [partnerId, setPartnerId] = useState(partner?.playerId ?? '')
  const changed = partnerId !== '' && partnerId !== partner?.playerId && p.options.some((o) => o.id === partnerId && !o.taken)

  const save = async () => {
    if (await p.onChangePartner(partnerId)) setEditing(false)
  }
  const withdraw = async () => {
    setConfirming(false)
    await p.onWithdraw()
  }

  return (
    <section aria-label="Your team" className="flex flex-col gap-4 rounded-2xl border border-ok/60 bg-surface p-5">
      <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ok">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Registered
      </p>
      <div className="flex items-center gap-3">
        <span className="flex -space-x-2">
          {p.team.players.map((pl) => (
            <Avatar key={pl.playerId} name={pl.name} avatarUrl={pl.avatarUrl} size={40} />
          ))}
        </span>
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink wrap-break-word">{teamName(p.team.players)}</h3>
          <p className="text-sm text-ink-soft">2 spots confirmed</p>
        </div>
      </div>

      {editing ? (
        <div className="flex flex-col gap-3">
          <PartnerSelect label="New partner" options={p.options} value={partnerId} onChange={setPartnerId} disabled={p.busy} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void save()} disabled={!changed || p.busy || !p.editable} className={btnBrand}>
              {p.busy && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />} Save pairing
            </button>
            <button type="button" onClick={() => setEditing(false)} disabled={p.busy} className={btnQuiet}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setPartnerId(partner?.playerId ?? '') // start from the current partner, not an old pick
              setEditing(true)
            }}
            disabled={!p.editable || p.busy} className={btnQuiet}>Edit pairing</button>
          <button type="button" onClick={() => setConfirming(true)} disabled={!p.editable || p.busy} className={btnQuiet}>Withdraw team</button>
        </div>
      )}
      {!p.editable && <p className="text-sm text-muted">Registration is closed, so the team can't change. Ask an organizer if you need to.</p>}
      {p.error && <p role="alert" className="text-sm font-semibold text-brand-hover">{p.error}</p>}

      {confirming && (
        <ModalShell title="Withdraw your team?" onClose={() => setConfirming(false)}>
          <p className="mt-3 text-sm text-ink-soft">
            {teamName(p.team.players)} will be taken off the list and the spot opens up for another team.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={modalBtnQuiet}>Keep team</button>
            <button type="button" onClick={() => void withdraw()} className={modalBtnDanger}>Withdraw team</button>
          </div>
        </ModalShell>
      )}
    </section>
  )
}
