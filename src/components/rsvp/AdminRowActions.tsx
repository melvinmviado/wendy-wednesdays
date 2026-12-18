import React, { useCallback } from 'react'
import type { useAdminRsvpPanel } from '../../hooks/useAdminRsvpPanel'
import type { PlayerScore } from '../../types/leaderboard'
import type { RsvpRosterEntry } from '../../types/rsvp'
import { validateGuestName } from '../../utils/guestName'
import { AdminRemoveButton } from './AdminRemoveButton'
import { AdminRenameGuestButton } from './AdminRenameGuestButton'

interface AdminRowActionsProps {
  entry: RsvpRosterEntry
  roster: RsvpRosterEntry[]
  players: PlayerScore[]
  panel: ReturnType<typeof useAdminRsvpPanel>
  /** Any admin change is in flight. */
  busy: boolean
  /** The run's capacity: removing a confirmed player then says who moves up from the waitlist. */
  capacity?: number
}

/** Who takes a confirmed spot when `entry` leaves: the first on the waitlist, if any. */
function movesUp(entry: RsvpRosterEntry, roster: RsvpRosterEntry[], capacity?: number): string | undefined {
  if (!capacity || entry.status !== 'in' || !entry.position || entry.position > capacity) return undefined
  return roster.find((e) => e.status === 'in' && e.position === capacity + 1)?.name
}

/**
 * Admin-only trailing controls for a roster row. A guest can be renamed and removed; a player can
 * only be removed (players are renamed on the Players page). Players go by player id, guests by
 * their RSVP id, never by name. The queue is ordered by RSVP time, so re-adding someone puts them
 * at the back: the remove question says so.
 */
export const AdminRowActions: React.FC<AdminRowActionsProps> = ({ entry, roster, players, panel, busy, capacity }) => {
  const { playerId, rsvpId, name, isGuest } = entry
  const { renameGuest } = panel
  const validate = useCallback(
    (next: string) =>
      validateGuestName(next, players, roster.filter((e) => e.isGuest).map((e) => ({ id: e.rsvpId, name: e.name })), rsvpId),
    [players, roster, rsvpId],
  )
  const save = useCallback((next: string) => renameGuest({ id: rsvpId, name }, next), [renameGuest, rsvpId, name])
  const confirm = () => {
    const up = movesUp(entry, roster, capacity)
    void (playerId ? panel.remove({ id: playerId, name }, up) : panel.removeGuest({ id: rsvpId, name }, up))
  }

  return (
    <>
      {isGuest && <AdminRenameGuestButton rowId={rsvpId} name={name} disabled={busy} validate={validate} onSave={save} />}
      <AdminRemoveButton
        rowId={playerId ?? rsvpId}
        name={name}
        disabled={busy}
        onConfirm={confirm}
        question={`Take ${name} off the list? If they're added again, they go to the back of the line.`}
      />
    </>
  )
}
