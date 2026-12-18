import React, { useEffect, useMemo, useState } from 'react'
import { Handshake, Search } from 'lucide-react'
import { useEventSettings } from '../../hooks/useEventSettings'
import { useAdminRsvpPanel } from '../../hooks/useAdminRsvpPanel'
import { useRsvp } from '../../hooks/useRsvp'
import type { PlayerScore } from '../../types/leaderboard'
import type { RsvpApi, RsvpRosterEntry } from '../../types/rsvp'
import { formatSessionDate } from '../../utils/rsvpSchedule'
import { Alert } from '@/components/ui/Alert'
import { inputClass } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/LoadingState'
import { AdminRowActions } from './AdminRowActions'
import { AdminRsvpMatches } from './AdminRsvpMatches'
import { RsvpAdminNotice } from './RsvpAdminNotice'
import { RsvpAdminTools } from './RsvpAdminTools'
import { RsvpScheduleInfo } from './RsvpScheduleInfo'
import { Group } from './RsvpGroup'
import { SHEET_POLL_MS } from './WhosPlayingSheet'

const notMine = () => false
/** More rows than this and the list starts folded behind a summary, so result entry stays near the top. */
export const LONG_LIST = 12

interface AdminRsvpListProps {
  players: PlayerScore[]
  /** Fixed Pairing Nights: individual adds are refused there (RV013), so only stray rows are shown, for clearing. */
  pairNightDates?: string[]
  /** Tests inject the demo API. */
  api?: RsvpApi
}

/** The next run's RSVP list shown inline for admins: add player / guest, remove, waitlist. Same data and actions as the dock's sheet. */
export const AdminRsvpList: React.FC<AdminRsvpListProps> = ({ players, pairNightDates = [], api }) => {
  const { settings } = useEventSettings()
  // Polls at the sheet's faster rate itself (one interval, not a second one on top of the default)
  const r = useRsvp({ isAdmin: true, settings, pollMs: SHEET_POLL_MS, ...(api ? { api } : {}) })
  const panel = useAdminRsvpPanel({ busy: r.adminBusy, add: r.adminAddRsvp, remove: r.adminRemoveRsvp, addGuest: r.adminAddGuest, removeGuest: r.adminRemoveGuest, renameGuest: r.adminRenameGuest })
  const [query, setQuery] = useState('')
  const capacity = r.capacity ?? 0
  const { ins, going, waitlist, takenIds } = useMemo(() => {
    const ins = r.roster.filter((e) => e.status === 'in')
    return {
      ins,
      going: ins.filter((e) => (e.position ?? 0) <= capacity),
      waitlist: ins.filter((e) => (e.position ?? 0) > capacity),
      takenIds: new Set(ins.flatMap((e) => (e.playerId ? [e.playerId] : []))),
    }
  }, [r.roster, capacity])
  const candidates = useMemo(() => players.filter((p) => !takenIds.has(p.id)), [players, takenIds])
  const long = ins.length > LONG_LIST
  // Folded or not is decided once, when the list first has rows; a poll that crosses LONG_LIST
  // later doesn't fold or unfold it under the admin (that would drop focus and the search).
  const [expanded, setExpanded] = useState<boolean | null>(null)
  const firstRows = ins.length > 0 && expanded === null
  useEffect(() => {
    if (firstRows) setExpanded(!long)
  }, [firstRows, long])
  const open = !long || !!expanded || !!query.trim()

  if (r.unavailable) return <p className="text-sm text-muted">RSVPs aren't set up on this database yet.</p>
  const empty = ins.length === 0
  const pairNight = !!r.sessionDate && pairNightDates.includes(r.sessionDate)
  const closed = !!r.cutoffAt && r.now >= r.cutoffAt

  // An optimistic row has no real id yet, so it gets no controls.
  const removeFor = (e: RsvpRosterEntry) =>
    e.rsvpId === 'pending' ? null : <AdminRowActions entry={e} roster={r.roster} players={players} panel={panel} busy={r.adminBusy} capacity={capacity} />

  const rows = (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <label htmlFor="rsvp-search" className="sr-only">Find a name on the list</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input id="rsvp-search" type="search" value={query} autoComplete="off" onChange={(e) => setQuery(e.target.value)} placeholder="Find a name…" className={`${inputClass} pl-9`} />
      </div>
      {query.trim() ? (
        <AdminRsvpMatches query={query} people={ins} capacity={capacity} action={removeFor} />
      ) : (
        <>
          <Group title="In" people={going} isMine={notMine} action={removeFor} />
          <Group title="Waitlist" people={waitlist} isMine={notMine} action={removeFor} />
        </>
      )}
    </div>
  )

  return (
    <section aria-labelledby="rsvp-heading" className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="border-b border-line p-4">
        <h2 id="rsvp-heading" className="text-lg font-bold text-ink">Next RSVP list</h2>
        {r.sessionDate && <p className="text-sm text-ink-soft">{formatSessionDate(r.sessionDate)} • {r.inCount}/{capacity} in</p>}
      </header>
      <RsvpScheduleInfo sessionDate={r.sessionDate} now={r.now} settings={settings} admin />
      {pairNight ? (
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <p className="flex items-start gap-2 text-sm text-ink-soft">
            <Handshake className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <span>
              {formatSessionDate(r.sessionDate!)} is a Fixed Pairing Night: add teams in Fixed Pairing teams above. Individual RSVPs
              can't be added; any still listed below can be removed.
            </span>
          </p>
          <RsvpAdminNotice notice={panel.notice} />
        </div>
      ) : (
        <RsvpAdminTools panel={panel} candidates={candidates} busy={r.adminBusy} closedForPlayers={closed} />
      )}
      <div className="flex flex-col gap-4 p-4">
        {r.loading && empty ? (
          <LoadingState label="Loading the list…" />
        ) : r.error && empty ? (
          <Alert tone="error" title="Couldn't load the list." onRetry={() => void r.refresh()} />
        ) : empty ? (
          <p className="py-6 text-center text-sm text-muted">{pairNight ? 'No individual RSVPs to clear.' : "Nobody's in yet."}</p>
        ) : (
          // One structure for short and long lists, so crossing LONG_LIST never remounts the rows
          <details open={open} onToggle={(e) => long && setExpanded(e.currentTarget.open)}>
            <summary className={long ? 'min-h-11 cursor-pointer content-center font-semibold text-ink' : 'hidden'}>
              {open ? 'The list' : 'Show the list'} ({going.length} in{waitlist.length ? `, ${waitlist.length} on the waitlist` : ''})
            </summary>
            <div className={long ? 'mt-3' : ''}>{rows}</div>
          </details>
        )}
        {r.error && !empty && (
          <Alert tone="warning" title="Couldn't refresh the list. It may be out of date." onRetry={() => void r.refresh()} />
        )}
      </div>
    </section>
  )
}
