import { useId, useState, type FormEvent } from 'react'
import { Loader2, LogIn, UserPlus } from 'lucide-react'
import { btnBrand } from '@/components/appStyles'
import type { PairPlayerRef } from '@/types/pairs'
import type { PartnerOption } from '@/utils/pairNights'
import { PartnerSelect } from './PartnerSelect'

/** Who is registering: signed out, signed in with nothing claimed, a claimed player, or the demo's pick. */
export type PairIdentity = 'signed-out' | 'no-player' | 'player' | 'demo'

interface TeamRegisterFormProps {
  identity: PairIdentity
  me: PairPlayerRef | null
  options: PartnerOption[]
  /** Demo mode only: everyone on the roster, for picking Player 1. */
  demoPlayers?: PairPlayerRef[]
  onPickMe?: (playerId: string | null) => void
  /** Why the form cannot be used right now ("Registration is closed."), or null. */
  blocked: string | null
  busy: boolean
  error: string | null
  onRegister: (partnerId: string) => void
  onSignIn: () => void
  onOpenLeaderboard: () => void
}

const card = 'flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5'
const field = 'w-full min-h-11 rounded-lg border border-line bg-ground px-3 text-ink'

/** Player 1 (you) + Player 2 (a roster player) → "Register team". */
export function TeamRegisterForm(p: TeamRegisterFormProps) {
  const [partnerId, setPartnerId] = useState('')
  const meId = useId()
  const whyId = useId()

  if (p.identity === 'signed-out' || p.identity === 'no-player') {
    const signedOut = p.identity === 'signed-out'
    return (
      <section aria-label="Register a team" className={card}>
        <p className="text-ink-soft">
          {signedOut
            ? 'Sign in to register a team of two. Your partner does not need an account.'
            : 'Claim your player first: open your name on the Leaderboard and ask to claim it. Once an admin approves, you can register a team here.'}
        </p>
        <button type="button" onClick={signedOut ? p.onSignIn : p.onOpenLeaderboard} className={`${btnBrand} self-start`}>
          {signedOut ? <LogIn className="h-4 w-4" aria-hidden="true" /> : null}
          {signedOut ? 'Sign in to register' : 'Go to the Leaderboard'}
        </button>
      </section>
    )
  }

  const chosen = p.options.find((o) => o.id === partnerId && !o.taken)
  const canSubmit = Boolean(p.me && chosen && !p.blocked && !p.busy)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (canSubmit && chosen) p.onRegister(chosen.id)
  }

  return (
    <form aria-label="Register a team" onSubmit={submit} className={card}>
      <h3 className="text-lg font-bold text-ink">Register your team</h3>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={meId} className="text-sm font-semibold text-ink-soft">Player 1 (you)</label>
        {p.identity === 'demo' ? (
          <select id={meId} className={field} value={p.me?.id ?? ''} onChange={(e) => p.onPickMe?.(e.target.value || null)}>
            <option value="">Pick your name…</option>
            {(p.demoPlayers ?? []).map((pl) => (
              <option key={pl.id} value={pl.id}>{pl.name}</option>
            ))}
          </select>
        ) : (
          <output id={meId} className={`${field} flex items-center bg-raised font-semibold`}>{p.me?.name}</output>
        )}
      </div>
      <PartnerSelect label="Player 2 (your partner)" options={p.options} value={partnerId} onChange={setPartnerId} disabled={p.busy} />
      <div id={whyId}>
        {p.blocked ? (
          <p className="text-sm text-muted">{p.blocked}</p>
        ) : (
          !chosen && <p className="text-sm text-muted">Pick your partner to register.</p>
        )}
        {p.error && <p role="alert" className="text-sm font-semibold text-brand-hover">{p.error}</p>}
      </div>
      <button type="submit" disabled={!canSubmit} aria-describedby={whyId} className={`${btnBrand} self-start`}>
        {p.busy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
        Register team
      </button>
      <p className="text-xs text-muted">Registering confirms both spots. You can change your partner or withdraw until registration closes.</p>
    </form>
  )
}
