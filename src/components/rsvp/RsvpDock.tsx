import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useEventSettings } from '../../hooks/useEventSettings'
import { useIsAdmin } from '../../hooks/useIsAdmin'
import { useMyPlayer } from '../../hooks/useMyPlayer'
import { useRsvp } from '../../hooks/useRsvp'
import { useDockAnnouncement } from '../../hooks/useDockAnnouncement'
import { useRsvpDockFlow } from '../../hooks/useRsvpDockFlow'
import type { ToastApi } from '../../hooks/useToasts'
import type { PlayerScore } from '../../types/leaderboard'
import type { RsvpApi } from '../../types/rsvp'
import { getDockView } from '../../utils/rsvpDockView'
import { formatCountdown } from '../../utils/rsvpCountdown'
import { formatEventDateTime } from '../../lib/datetime'
import { getScheduleTimestamps, getSessionTimeZone } from '../../utils/rsvpSchedule'
import { RsvpBar } from './RsvpBar'
import { WhosPlayingSheet } from './WhosPlayingSheet'
import { courtBoardPath } from '../../lib/publicCourtBoard'
import { useCourtsPublished } from '../../hooks/usePublicCourtBoard'
import { PairNightDockBar } from './PairNightDockBar'
import { DockShell } from './DockShell'

export { UNDO_MS } from '../../hooks/useRsvpDockFlow'

interface RsvpDockProps {
  players: PlayerScore[]
  toast: Pick<ToastApi, 'push' | 'dismiss'>
  /** Tests inject one; the app uses Supabase or the in-memory demo. */
  api?: RsvpApi
  /**
   * Fixed Pairing Nights (YYYY-MM-DD). When the current run is one of them the bar points to team
   * registration instead. While this is null (still loading) nothing shows, so the RSVP bar never
   * flashes up for a night it won't serve.
   */
  pairNightDates?: string[] | null
  /** Opens the Fixed Pairing tab (from the Fixed Pairing Night bar). */
  onOpenPairs?: () => void
}

/** The weekly RSVP bar. Mount it once at the app root; DockShell keeps the page clear of it. */
export const RsvpDock: React.FC<RsvpDockProps> = ({ players, toast, api, pairNightDates = [], onOpenPairs }) => {
  const claimed = useMyPlayer()
  const { isAdmin } = useIsAdmin()
  const { settings, refetch: refetchSettings } = useEventSettings()
  const r = useRsvp({ claimedPlayer: claimed, api, isAdmin, settings })
  const { user } = useAuth()
  const sectionRef = useRef<HTMLElement>(null)
  // Where focus goes when the sheet closes and the button that opened it is gone (it became Going).
  const primaryRef = useMemo(
    () => ({
      get current() {
        return sectionRef.current?.querySelector<HTMLElement>('[data-dock-primary]') ?? sectionRef.current?.querySelector<HTMLElement>('button') ?? null
      },
    }),
    [],
  )

  // The server refused for a closed cutoff: our copy of the settings is behind an admin's change.
  const refused = r.actionError?.code === 'CUTOFF_PASSED'
  useEffect(() => {
    if (refused) void refetchSettings()
  }, [refused, refetchSettings])

  // Only worth a mention inside the last day; the sheet always has the full time.
  const untilClose = r.cutoffAt ? r.cutoffAt.getTime() - r.now.getTime() : 0
  const closesIn = (r.phase === 'open' || r.phase === 'full') && untilClose > 0 && untilClose < 86_400_000 ? formatCountdown(untilClose) : null
  const openAt = r.sessionDate && r.phase === 'upcoming' ? getScheduleTimestamps(r.sessionDate, settings).openAt : null
  const opensAt = openAt && r.sessionDate ? formatEventDateTime(openAt.toISOString(), getSessionTimeZone(r.sessionDate, settings)) : null
  const view = getDockView({ ...r, failed: r.error !== null, capacity: r.capacity, closesIn, opensAt })
  const announcement = useDockAnnouncement(view)
  const flow = useRsvpDockFlow({ r, view, toast, sectionRef, userId: user?.id ?? null })

  // Hooks must stay above the early returns below: `unavailable` can flip after the first render.
  const refreshRef = useRef(r.refresh)
  refreshRef.current = r.refresh
  const refresh = useCallback(() => void refreshRef.current(), [])
  const courtsPublished = useCourtsPublished(r.sessionDate)
  const courtsHref = courtsPublished && r.sessionDate ? courtBoardPath(r.sessionDate) : null

  if (r.unavailable) return null // the RSVP migration is not applied: stay out of the way
  // Teams register on the Fixed Pairing tab; the database refuses individual RSVPs (RV013).
  if (pairNightDates === null) return null
  if (r.sessionDate && pairNightDates.includes(r.sessionDate)) return <PairNightDockBar sessionDate={r.sessionDate} onOpenPairs={onOpenPairs} />

  const mineCancellable = view.kind === 'going' || view.kind === 'waitlisted'

  return (
    <>
      <DockShell label="Weekly RSVP" ref={sectionRef}>
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>
        <RsvpBar
          view={view}
          busy={r.busy}
          undoing={flow.undoing}
          retrying={flow.retrying}
          retryFailed={flow.retryFailed}
          onOpenSheet={flow.openSheet}
          onJoin={flow.join}
          onCancel={flow.cancel}
          onRetry={() => void flow.retry()}
          courtsHref={courtsHref}
        />
      </DockShell>

      {flow.sheetOpen && (
        <WhosPlayingSheet
          phase={r.phase}
          sessionDate={r.sessionDate}
          courtsHref={courtsHref}
          now={r.now}
          settings={settings}
          capacity={r.capacity ?? 0}
          inCount={r.inCount}
          waitlistCount={r.waitlistCount}
          roster={r.roster}
          players={players}
          identity={r.identity}
          identityLocked={claimed !== null}
          onPick={flow.pick}
          confirm={flow.confirming ?? undefined}
          onConfirm={(who) => void flow.confirmRsvp(who)}
          onCancelConfirm={flow.cancelConfirm}
          onForget={r.forgetIdentity}
          onChangeName={flow.changeName}
          onCancelMine={mineCancellable ? flow.cancelFromSheet : undefined}
          loading={r.loading}
          error={r.error !== null}
          onRefresh={refresh}
          onRetry={flow.retry}
          admin={isAdmin ? { busy: r.adminBusy, add: r.adminAddRsvp, remove: r.adminRemoveRsvp, addGuest: r.adminAddGuest, removeGuest: r.adminRemoveGuest, renameGuest: r.adminRenameGuest } : undefined}
          onClose={flow.closeSheet}
          returnFocusRef={primaryRef}
        />
      )}
    </>
  )
}
