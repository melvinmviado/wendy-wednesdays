import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { AdminRsvpList } from '../../components/rsvp/AdminRsvpList'
import { WeeklyEntryScreen } from '../../components/WeeklyEntryScreen'
import { RosterGate } from '../../components/admin/RosterGate'
import { useAuth } from '../../context/AuthContext'
import { usePlayers } from '../../hooks/usePlayers'
import { usePairNights } from '../../hooks/usePairNights'
import { PairNightNotice } from '../../components/admin/PairNightNotice'
import { AdminPairTeams } from '../../components/admin/AdminPairTeams'
import { getNonCountingNightsNear } from '../../utils/pairNights'
import { ADMIN_ROUTES } from './adminRoutes'
import { useAdminContext } from './adminContext'

/**
 * Weekly event: the teams of any coming Fixed Pairing Night, the next RSVP list (inline, with add
 * player / guest), then result entry.
 */
export function AdminEventPage() {
  const { isConfigured } = useAuth()
  const navigate = useNavigate()
  const { toasts } = useAdminContext()
  const { players, refresh, addPlayer, loaded, dbError } = usePlayers(isConfigured)
  const { nights, now } = usePairNights()
  const comingPairNights = useMemo(
    () => nights.filter((n) => n.format === 'fixed_pairs' && now.getTime() < n.eventEndAt.getTime()),
    [nights, now],
  )
  const breakNights = useMemo(() => getNonCountingNightsNear(nights, now), [nights, now])
  return (
    <>
      {comingPairNights.length > 0 && <AdminPairTeams nights={comingPairNights} now={now} players={players} toast={toasts.push} />}
      <AdminRsvpList players={players} />
      <PairNightNotice nights={breakNights} />
      <RosterGate loaded={loaded} error={dbError} onRetry={() => void refresh()}>
        <WeeklyEntryScreen
          roster={players}
          onBackToLeaderboard={() => navigate(ADMIN_ROUTES.dashboard)}
          onLeaderboardUpdated={refresh}
          onAddNewPlayerToRoster={addPlayer}
          breakNights={breakNights}
        />
      </RosterGate>
    </>
  )
}
