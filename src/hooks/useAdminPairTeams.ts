import { useCallback, useEffect, useRef, useState } from 'react'
import { pairApi } from '@/data/pairApi'
import { RSVP_POLL_MS } from '@/hooks/useRsvpSync'
import { PairError, type PairAdminWithdrawResult, type PairApi, type PairResult, type PairRoster, type PairTeamResult } from '@/types/pairs'
import { toPairError } from '@/utils/pairErrors'
import { PAIR_NIGHTS_CHANGED } from './usePairNights'

/**
 * One Fixed Pairing Night's teams for admins, polled like the public list, with Add (any two
 * players, open or closed) and Remove. Remove shows at once and rolls back if refused; Add waits
 * for the server, which picks the team's place. Actions never throw.
 */
export function useAdminPairTeams(sessionDate: string | null, api: PairApi = pairApi, pollMs: number = RSVP_POLL_MS) {
  const [roster, setRoster] = useState<PairRoster | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<PairError | null>(null)
  const [pendingKind, setPendingKind] = useState<'add' | 'remove' | null>(null)
  const apiRef = useRef(api)
  apiRef.current = api
  const rosterRef = useRef(roster)
  rosterRef.current = roster
  const epoch = useRef(0) // a read from before a change (or for another night) is dropped
  const pending = useRef(false)

  const refresh = useCallback(async () => {
    if (!sessionDate) return
    const startedIn = epoch.current
    try {
      const next = await apiRef.current.getRoster(sessionDate)
      if (startedIn !== epoch.current || pending.current) return
      setRoster(next)
      setError(null)
    } catch (e) {
      if (startedIn === epoch.current) setError(toPairError(e))
    } finally {
      if (startedIn === epoch.current) setLoading(false)
    }
  }, [sessionDate])

  useEffect(() => {
    epoch.current += 1
    setRoster(null)
    setError(null)
    setLoading(true)
    void refresh()
    if (!sessionDate) return
    const step = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const id = setInterval(step, pollMs)
    document.addEventListener('visibilitychange', step)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', step)
    }
  }, [sessionDate, refresh, pollMs])

  const run = useCallback(
    async <T,>(kind: 'add' | 'remove', send: () => Promise<T>, guess?: (r: PairRoster) => PairRoster): Promise<PairResult<T>> => {
      if (pending.current) return { ok: false, error: new PairError('BUSY') }
      const before = rosterRef.current
      pending.current = true
      epoch.current += 1
      setPendingKind(kind)
      if (before && guess) setRoster(guess(before))
      try {
        const data = await send()
        window.dispatchEvent(new Event(PAIR_NIGHTS_CHANGED)) // team counts elsewhere on the page
        return { ok: true, data }
      } catch (e) {
        setRoster(before)
        return { ok: false, error: toPairError(e) }
      } finally {
        pending.current = false
        epoch.current += 1
        setPendingKind(null)
        void refresh()
      }
    },
    [refresh],
  )

  const add = useCallback(
    (player1Id: string, player2Id: string): Promise<PairResult<PairTeamResult>> =>
      sessionDate
        ? run('add', () => apiRef.current.adminRegister({ sessionDate, player1Id, player2Id }))
        : Promise.resolve({ ok: false, error: new PairError('NOT_PAIR_NIGHT') }),
    [run, sessionDate],
  )

  const remove = useCallback(
    (teamId: string): Promise<PairResult<PairAdminWithdrawResult>> =>
      run(
        'remove',
        () => apiRef.current.adminWithdraw({ teamId }),
        (r) => ({ ...r, teams: r.teams.filter((t) => t.teamId !== teamId), teamCount: Math.max(0, r.teamCount - 1) }),
      ),
    [run],
  )

  // Separate flags, so removing a team never shows the Add button as busy (and the other way round).
  return { roster, loading, error, busy: pendingKind !== null, adding: pendingKind === 'add', removing: pendingKind === 'remove', refresh, add, remove }
}
