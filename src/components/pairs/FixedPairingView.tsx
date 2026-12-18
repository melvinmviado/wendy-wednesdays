import { useMemo, useState } from 'react'
import { CalendarX2 } from 'lucide-react'
import { PAIR_REGISTRATION_TITLE } from '@/content/pairRegistration'
import { useAuth } from '@/context/AuthContext'
import { useMyPlayer } from '@/hooks/useMyPlayer'
import { usePairRegistration } from '@/hooks/usePairRegistration'
import type { ToastApi } from '@/hooks/useToasts'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairApi, PairNight, PairPlayerRef } from '@/types/pairs'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingState } from '@/components/ui/LoadingState'
import { useTabs } from '@/components/ui/Tabs'
import { defaultPairNight, registrationWindow, weekdayDate } from '@/utils/pairNights'
import { PairNightHeader } from './PairNightHeader'
import { PairNightToggle } from './PairNightToggle'
import { PairRegistrationInfo } from './PairRegistrationInfo'
import { PairTeamList } from './PairTeamList'
import { SelfRegistrationPanel, toRef } from './SelfRegistrationPanel'
import type { PairIdentity } from './TeamRegisterForm'

export { UNDO_MS } from './SelfRegistrationPanel'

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

/** The Fixed Pairing tab: pick a night, see how to register and the teams (and, if enabled, manage yours). */
export function FixedPairingView({ nights, now, players, onSignIn, onOpenLeaderboard, toast, api, selfRegistration = false }: FixedPairingViewProps) {
  const { isConfigured, isSignedIn, user } = useAuth()
  const claimed = useMyPlayer()
  const [picked, setPicked] = useState<string | null>(null)
  const [demoMeId, setDemoMeId] = useState<string | null>(null)
  const night = nights.find((n) => n.sessionDate === picked) ?? defaultPairNight(nights, now)
  const tabs = useTabs({ values: nights.map((n) => n.sessionDate), value: night?.sessionDate ?? '', onChange: setPicked, idBase: 'pair-night' })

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

  if (!night) return <EmptyState icon={CalendarX2} title="No Fixed Pairing Nights coming up." />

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

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h2 className="text-3xl font-black tracking-tight text-ink">Fixed Pairing Nights</h2>
        <p className="mt-2 text-ink-soft">Play the whole night with one partner. These nights award no season points.</p>
      </header>
      <PairNightToggle nights={nights} selected={night.sessionDate} onSelect={setPicked} tabs={tabs} />

      <div {...(nights.length > 1 ? tabs.panelProps : {})} className="flex flex-col gap-6">
        <PairNightHeader night={night} teamCount={teamCount} capacity={capacity} now={now} />

        {/* The instructions don't depend on the roster: they show while it loads or if it fails. */}
        {!selfRegistration && (
          <section aria-label={PAIR_REGISTRATION_TITLE} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-lg font-bold text-ink">{PAIR_REGISTRATION_TITLE}</h3>
            <PairRegistrationInfo nightLabel={weekdayDate(night.sessionDate)} compact />
          </section>
        )}

        {!roster && reg.loading ? (
          <LoadingState label="Loading teams…" boxed />
        ) : !roster ? (
          <Alert tone="error" title="Couldn't load the teams." onRetry={() => void reg.refresh()}>
            {reg.error?.message}
          </Alert>
        ) : (
          <>
            {selfRegistration && (
              <SelfRegistrationPanel
                sessionDate={night.sessionDate}
                reg={reg}
                identity={identity}
                me={me}
                players={players}
                regWindow={regWindow}
                blocked={blocked}
                toast={toast}
                onPickMe={setDemoMeId}
                onSignIn={onSignIn}
                onOpenLeaderboard={onOpenLeaderboard}
              />
            )}
            {reg.error && (
              <Alert tone="warning" title="Couldn't refresh the teams. Showing the last copy we had." onRetry={() => void reg.refresh()} />
            )}
            <PairTeamList teams={roster.teams} myTeamId={roster.myTeamId} closed={regWindow === 'closed'} />
          </>
        )}
      </div>
    </div>
  )
}
