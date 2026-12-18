import { useMemo, useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { PAIR_REGISTRATION_TITLE } from '@/content/pairRegistration'
import { useAuth } from '@/context/AuthContext'
import { useMyPlayer } from '@/hooks/useMyPlayer'
import { usePairRegistration } from '@/hooks/usePairRegistration'
import type { ToastApi } from '@/hooks/useToasts'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairApi, PairNight, PairPlayerRef } from '@/types/pairs'
import { defaultPairNight, getPartnerOptions, registrationWindow } from '@/utils/pairNights'
import { PairNightHeader } from './PairNightHeader'
import { PairNightToggle } from './PairNightToggle'
import { PairRegistrationInfo } from './PairRegistrationInfo'
import { PairTeamList } from './PairTeamList'
import { RegisteredTeamCard } from './RegisteredTeamCard'
import { TeamRegisterForm, type PairIdentity } from './TeamRegisterForm'

interface FixedPairingViewProps {
  /** The visible Fixed Pairing Nights (usePairNights().visibleNights). */
  nights: PairNight[]
  now: Date
  /** Active roster players: the partner list. */
  players: PlayerScore[]
  onSignIn: () => void
  onOpenLeaderboard: () => void
  /** With it, Withdraw waits UNDO_MS behind an Undo toast before telling the server. */
  toast?: Pick<ToastApi, 'push'>
  /** Tests inject one; the app uses Supabase or the demo. */
  api?: PairApi
  /**
   * Players register and manage their own team on the site. Off by default: the organizers run
   * sign-up through the group chat poll and add teams in admin, so the tab shows how to register.
   */
  selfRegistration?: boolean
}

/** How long a withdraw can be undone (the same window as cancelling an RSVP). */
export const UNDO_MS = 5000

const toRef = (p: { id: string; name: string; avatarUrl?: string | null }): PairPlayerRef => ({ id: p.id, name: p.name, avatarUrl: p.avatarUrl ?? null })

/** The Fixed Pairing tab: pick a night, see its teams, and register, edit or withdraw yours. */
export function FixedPairingView({ nights, now, players, onSignIn, onOpenLeaderboard, toast, api, selfRegistration = false }: FixedPairingViewProps) {
  const { isConfigured, isSignedIn, user } = useAuth()
  const claimed = useMyPlayer()
  const [picked, setPicked] = useState<string | null>(null)
  const [demoMeId, setDemoMeId] = useState<string | null>(null)
  const night = nights.find((n) => n.sessionDate === picked) ?? defaultPairNight(nights, now)

  const identity: PairIdentity = !isConfigured
    ? 'demo'
    : !isSignedIn || !user || user.is_anonymous
      ? 'signed-out'
      : claimed
        ? 'player'
        : 'no-player'
  const me = useMemo<PairPlayerRef | null>(() => {
    if (identity === 'demo') {
      const p = players.find((x) => x.id === demoMeId)
      return p ? toRef(p) : null
    }
    if (identity !== 'player' || !claimed) return null
    return toRef(players.find((x) => x.id === claimed.id) ?? claimed)
  }, [identity, demoMeId, claimed, players])

  const reg = usePairRegistration(night?.sessionDate ?? null, { me, api })
  const roster = reg.roster

  if (!night) {
    return <p className="rounded-xl border border-line bg-surface p-6 text-center text-muted">No Fixed Pairing Nights coming up.</p>
  }

  const teamCount = roster?.teamCount ?? night.teamCount
  const capacity = roster?.capacity ?? night.capacity
  const regWindow = registrationWindow(night, now)
  const blocked =
    regWindow === 'closed'
      ? 'Registration is closed.'
      : regWindow === 'not_open'
        ? "Registration hasn't opened yet."
        : teamCount >= capacity
          ? 'Every team spot is taken.'
          : null
  const teams = roster?.teams ?? []
  const actionError = reg.actionError?.message ?? null

  const withdraw = async (): Promise<boolean> => {
    if (!toast) return (await reg.withdraw()).ok
    const res = reg.withdrawWithUndo({
      delayMs: UNDO_MS,
      onSettled: (s) => {
        if (!s.ok) toast.push('error', s.error.message) // the team is already back on screen
      },
    })
    if (!res.ok) return false
    const { undo } = res.data
    toast.push('success', 'Team withdrawn.', { durationMs: UNDO_MS, action: { label: 'Undo', onClick: () => void undo() } })
    return true
  }

  return (
    <div className="flex flex-col gap-6">
      <PairNightToggle nights={nights} selected={night.sessionDate} onSelect={setPicked} />
      <PairNightHeader night={night} teamCount={teamCount} now={now} />

      {!roster && reg.loading ? (
        <p role="status" className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> Loading teams…
        </p>
      ) : !roster ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-brand bg-brand-soft p-4 text-sm text-ink">
          <AlertTriangle className="h-5 w-5 shrink-0 text-brand-hover" aria-hidden="true" />
          <p className="min-w-0 flex-1">Couldn't load the teams. {reg.error?.message}</p>
          <button type="button" onClick={() => void reg.refresh()} className="shrink-0 font-bold underline cursor-pointer">
            Try again
          </button>
        </div>
      ) : (
        <>
          {!selfRegistration ? (
            <section aria-label={PAIR_REGISTRATION_TITLE} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
              <h3 className="text-lg font-bold text-ink">{PAIR_REGISTRATION_TITLE}</h3>
              <PairRegistrationInfo />
            </section>
          ) : reg.myTeam ? (
            <RegisteredTeamCard
              key={`${night.sessionDate}:${reg.myTeam.teamId}`}
              team={reg.myTeam}
              meId={me?.id ?? null}
              options={getPartnerOptions(players, teams, me?.id ?? null, reg.myTeam.teamId)}
              editable={regWindow === 'open'}
              busy={reg.busy}
              error={actionError}
              onChangePartner={async (id) => (await reg.changePartner(toRef(players.find((x) => x.id === id) ?? { id, name: 'Partner' }))).ok}
              onWithdraw={withdraw}
            />
          ) : (
            <TeamRegisterForm
              key={night.sessionDate}
              identity={identity}
              me={me}
              options={getPartnerOptions(players, teams, me?.id ?? null)}
              demoPlayers={identity === 'demo' ? players.map(toRef).sort((a, b) => a.name.localeCompare(b.name)) : undefined}
              onPickMe={setDemoMeId}
              blocked={blocked}
              busy={reg.busy}
              error={actionError}
              onRegister={(id) => void reg.register(toRef(players.find((x) => x.id === id) ?? { id, name: 'Partner' }))}
              onSignIn={onSignIn}
              onOpenLeaderboard={onOpenLeaderboard}
            />
          )}
          {reg.error && <p className="text-sm text-muted">Couldn't refresh the teams ({reg.error.message}). They may be out of date.</p>}
          <PairTeamList teams={teams} capacity={capacity} myTeamId={roster.myTeamId} />
        </>
      )}
    </div>
  )
}
