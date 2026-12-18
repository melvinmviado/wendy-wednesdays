import type { usePairRegistration } from '@/hooks/usePairRegistration'
import type { ToastApi } from '@/hooks/useToasts'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairPlayerRef } from '@/types/pairs'
import { getPartnerOptions, type RegistrationWindow } from '@/utils/pairNights'
import { RegisteredTeamCard } from './RegisteredTeamCard'
import { TeamRegisterForm, type PairIdentity } from './TeamRegisterForm'

/** How long a withdraw can be undone (the same window as cancelling an RSVP). */
export const UNDO_MS = 5000

export const toRef = (p: { id: string; name: string; avatarUrl?: string | null }): PairPlayerRef => ({
  id: p.id,
  name: p.name,
  avatarUrl: p.avatarUrl ?? null,
})

interface SelfRegistrationPanelProps {
  sessionDate: string
  reg: ReturnType<typeof usePairRegistration>
  identity: PairIdentity
  me: PairPlayerRef | null
  players: PlayerScore[]
  regWindow: RegistrationWindow
  blocked: string | null
  toast?: Pick<ToastApi, 'push'>
  onPickMe: (playerId: string | null) => void
  onSignIn: () => void
  onOpenLeaderboard: () => void
}

/** The on-site team form, or your team's card (off in the app: teams sign up in the group chat). */
export function SelfRegistrationPanel(p: SelfRegistrationPanelProps) {
  const { reg, players, me } = p
  const teams = reg.roster?.teams ?? []
  const actionError = reg.actionError?.message ?? null
  const partner = (id: string) => toRef(players.find((x) => x.id === id) ?? { id, name: 'Partner' })

  const withdraw = async (): Promise<boolean> => {
    if (!p.toast) return (await reg.withdraw()).ok
    const toast = p.toast
    const res = reg.withdrawWithUndo({
      delayMs: UNDO_MS,
      onSettled: (s) => {
        if (!s.ok) toast.push('error', s.error.message) // the team is already back on screen
      },
    })
    if (!res.ok) return false
    // undo returns false once the withdraw was sent (e.g. the page was hidden): the toast says so
    toast.push('success', 'Team withdrawn.', { durationMs: UNDO_MS, action: { label: 'Undo', onClick: res.data.undo } })
    return true
  }

  if (reg.myTeam) {
    return (
      <RegisteredTeamCard
        key={`${p.sessionDate}:${reg.myTeam.teamId}`}
        team={reg.myTeam}
        meId={me?.id ?? null}
        options={getPartnerOptions(players, teams, me?.id ?? null, reg.myTeam.teamId)}
        editable={p.regWindow === 'open'}
        busy={reg.busy}
        error={actionError}
        onChangePartner={async (id) => (await reg.changePartner(partner(id))).ok}
        onWithdraw={withdraw}
      />
    )
  }
  return (
    <TeamRegisterForm
      key={p.sessionDate}
      identity={p.identity}
      me={me}
      options={getPartnerOptions(players, teams, me?.id ?? null)}
      demoPlayers={p.identity === 'demo' ? players.map(toRef).sort((a, b) => a.name.localeCompare(b.name)) : undefined}
      onPickMe={p.onPickMe}
      blocked={p.blocked}
      busy={reg.busy}
      error={actionError}
      onRegister={(id) => void reg.register(partner(id))}
      onSignIn={p.onSignIn}
      onOpenLeaderboard={p.onOpenLeaderboard}
    />
  )
}
