import React, { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { LoadingState } from '@/components/ui/LoadingState'
import { useBackdropClose } from '@/hooks/useBackdropClose'
import { useAdminRsvpPanel } from '../../hooks/useAdminRsvpPanel'
import { useDialogBehavior } from '../../hooks/useDialogBehavior'
import type { PlayerScore } from '../../types/leaderboard'
import type { RsvpAdminActions, RsvpError, RsvpIdentity, RsvpRosterEntry } from '../../types/rsvp'
import type { EventSettings } from '../../lib/eventSettings'
import type { RsvpPhase } from '../../utils/rsvpSchedule'
import { AdminRowActions } from './AdminRowActions'
import { Group } from './RsvpGroup'
import { RsvpAdminTools } from './RsvpAdminTools'
import { RsvpConfirmPanel } from './RsvpConfirmPanel'
import { RsvpIdentityPicker } from './RsvpIdentityPicker'
import { RsvpScheduleInfo } from './RsvpScheduleInfo'
import { SHORT_SCREEN, WhosPlayingHeader } from './WhosPlayingHeader'

interface WhosPlayingSheetProps {
  phase: RsvpPhase | null
  sessionDate: string | null
  /** The run's Court Board, once its courts are published. */
  courtsHref?: string | null
  /** The server-corrected clock, and the admin's settings (null = built-in weekly schedule). */
  now: Date
  settings: EventSettings | null
  capacity: number
  inCount: number
  /** How many are already waiting: the waitlist confirm says where you would land. */
  waitlistCount?: number
  roster: RsvpRosterEntry[]
  players: PlayerScore[]
  identity: RsvpIdentity | null
  /** Signed-in with a claimed player: the name is fixed, so there is no picker or "not you". */
  identityLocked: boolean
  /** A name was chosen: ask the dock to open the confirmation. Nothing is sent yet. */
  onPick: (identity: RsvpIdentity) => void
  /** Set while the inline "Add X to the run?" step is showing. */
  confirm?: { identity: RsvpIdentity; busy: boolean; error: RsvpError | null }
  onConfirm: (identity?: RsvpIdentity) => void
  onCancelConfirm: () => void
  onForget: () => void
  /** "Not X? Change name" in the confirm step: back to the picker, forgetting the remembered name. */
  onChangeName?: () => void
  /** Cancels your own spot from your row (the dock's Cancel, with its Undo toast). */
  onCancelMine?: () => void
  onClose: () => void
  loading?: boolean
  error?: boolean
  /** Re-reads the roster; called on a short timer while the sheet is open. */
  onRefresh?: () => void
  /** "Try again" after a failed load; the button shows busy until it settles. Falls back to onRefresh. */
  onRetry?: () => Promise<void>
  /** Admins only: add or remove any player. Everyone else leaves this out. */
  admin?: RsvpAdminActions
  /** Where focus goes on close when the button that opened the sheet is gone. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

export const SHEET_POLL_MS = 10_000
const WAITLIST_NOTE = 'If someone drops out, the first person here moves up automatically. Check back before Wednesday.'

/** Who's Playing: the week's list in order, then the waitlist. Also where a first-time visitor says who they are. */
export const WhosPlayingSheet: React.FC<WhosPlayingSheetProps> = (p) => {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useDialogBehavior(true, panelRef, p.onClose, { returnFocusRef: p.returnFocusRef })
  const backdrop = useBackdropClose(p.onClose)
  const { onRefresh } = p
  const panel = useAdminRsvpPanel(p.admin)
  const [retrying, setRetrying] = useState(false)
  useEffect(() => {
    if (!onRefresh) return
    onRefresh()
    const id = setInterval(() => { if (document.visibilityState === 'visible') onRefresh() }, SHEET_POLL_MS)
    return () => clearInterval(id)
  }, [onRefresh])

  const { going, waitlist, takenIds } = useMemo(() => {
    const ins = p.roster.filter((e) => e.status === 'in')
    return {
      going: ins.filter((e) => (e.position ?? 0) <= p.capacity),
      waitlist: ins.filter((e) => (e.position ?? 0) > p.capacity),
      takenIds: new Set(ins.flatMap((e) => (e.playerId ? [e.playerId] : []))),
    }
  }, [p.roster, p.capacity])

  const candidates = useMemo(() => p.players.filter((pl) => !takenIds.has(pl.id)), [p.players, takenIds])
  // An optimistic row has no real id yet, so it gets no controls.
  const removeFor = (e: RsvpRosterEntry) =>
    !p.admin || e.rsvpId === 'pending' ? null : <AdminRowActions entry={e} roster={p.roster} players={p.players} panel={panel} busy={p.admin.busy} capacity={p.capacity} />
  const isMine = (e: RsvpRosterEntry) =>
    !!p.identity && (p.identity.kind === 'player' ? e.playerId === p.identity.playerId : e.isGuest && e.name.toLowerCase() === p.identity.name.trim().toLowerCase())
  // Picking is only useful while changes are still possible
  const canPick = !p.identity && !p.identityLocked && (p.phase === 'open' || p.phase === 'full')
  const picking = canPick && !p.confirm
  const empty = going.length + waitlist.length === 0
  const closedForPlayers = p.phase === 'locked' || p.phase === 'live'
  const retry = async () => {
    setRetrying(true)
    await (p.onRetry ? p.onRetry() : Promise.resolve(p.onRefresh?.()))
    setRetrying(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ground/90 motion-safe:animate-backdrop-in sm:items-center sm:p-4" {...backdrop}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface outline-none motion-safe:animate-sheet-up sm:max-w-lg sm:rounded-2xl sm:motion-safe:animate-dialog-in"
      >
        <WhosPlayingHeader titleId={titleId} live={p.phase === 'live'} sessionDate={p.sessionDate} inCount={p.inCount} capacity={p.capacity} courtsHref={p.courtsHref} onClose={p.onClose} />
        {/* While picking a name on a short phone, the times give way to the list (they are in the dock too). */}
        <div className={picking ? `${SHORT_SCREEN}:hidden` : undefined}>
          <RsvpScheduleInfo sessionDate={p.sessionDate} now={p.now} settings={p.settings} admin={!!p.admin} />
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))]">
          {p.admin && <RsvpAdminTools panel={panel} candidates={candidates} busy={p.admin.busy} closedForPlayers={closedForPlayers} />}
          {p.confirm && (
            <RsvpConfirmPanel
              identity={p.confirm.identity}
              sessionDate={p.sessionDate}
              waitlist={p.phase === 'full' ? { capacity: p.capacity, joinNumber: (p.waitlistCount ?? waitlist.length) + 1 } : null}
              busy={p.confirm.busy}
              error={p.confirm.error}
              onConfirm={() => p.onConfirm()}
              onCancel={p.onCancelConfirm}
              onUseSuggestion={p.onConfirm}
              onChangeName={p.identityLocked ? undefined : p.onChangeName}
            />
          )}
          {/* Hidden, not unmounted, while confirming: Cancel brings back what was typed. */}
          {canPick && (
            <div hidden={!!p.confirm}>
              <RsvpIdentityPicker players={p.players} takenIds={takenIds} onPick={p.onPick} />
            </div>
          )}
          <div className="flex flex-col gap-4 p-4">
            {p.loading && empty ? (
              <LoadingState label="Loading the list…" boxed />
            ) : p.error && empty ? (
              <Alert tone="error" title="Couldn't load the list.">
                <p>Check your connection, then try again.</p>
                <Button busy={retrying} onClick={() => void retry()} className="mt-2">
                  {retrying ? 'Trying…' : 'Try again'}
                </Button>
              </Alert>
            ) : empty ? (
              <p className="py-8 text-center text-muted">Nobody's in yet. Be the first.</p>
            ) : (
              <>
                <Group title="Going" people={going} isMine={isMine} action={removeFor} onCancelMine={p.onCancelMine} />
                <Group title="Waitlist" people={waitlist} isMine={isMine} action={removeFor} note={WAITLIST_NOTE} onCancelMine={p.onCancelMine} />
              </>
            )}
            {p.identity && !p.identityLocked && (
              <p className="text-sm text-muted">
                You're {p.identity.name}.{' '}
                <button type="button" onClick={p.onForget} className="min-h-11 cursor-pointer font-semibold text-ink underline underline-offset-2">Not you?</button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
