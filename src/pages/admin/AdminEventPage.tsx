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
import { EventJumpNav, type JumpTarget } from '../../components/admin/EventJumpNav'
import { getNonCountingNightsNear } from '../../utils/pairNights'
import { ADMIN_ROUTES } from './adminRoutes'
import { useAdminContext } from './adminContext'

const anchor = 'scroll-mt-4 focus:outline-none'

/**
 * Weekly event: the teams of any coming Fixed Pairing Night, the next RSVP list (inline, with add
 * player / guest), then result entry. A jump bar at the top reaches each section, so recording
 * results doesn't mean scrolling past the whole list.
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
  const pairNightDates = useMemo(() => nights.filter((n) => n.format === 'fixed_pairs').map((n) => n.sessionDate), [nights])
  const breakNights = useMemo(() => getNonCountingNightsNear(nights, now), [nights, now])
  const targets: JumpTarget[] = [
    ...(comingPairNights.length > 0 ? [{ id: 'event-pair-teams', label: 'Pair teams' }] : []),
    { id: 'event-rsvps', label: 'RSVPs' },
    { id: 'event-results', label: 'Results' },
  ]
  return (
    <>
      <EventJumpNav targets={targets} />
      {comingPairNights.length > 0 && (
        <div id="event-pair-teams" tabIndex={-1} className={anchor}>
          <AdminPairTeams nights={comingPairNights} now={now} players={players} toast={toasts.push} />
        </div>
      )}
      <div id="event-rsvps" tabIndex={-1} className={anchor}>
        <AdminRsvpList players={players} pairNightDates={pairNightDates} />
      </div>
      <div id="event-results" tabIndex={-1} className={`${anchor} flex flex-col gap-4`}>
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
      </div>
    </>
  )
}
