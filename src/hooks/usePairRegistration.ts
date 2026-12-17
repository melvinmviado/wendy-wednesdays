import { useCallback, useEffect, useRef, useState } from 'react'
import { pairApi } from '@/data/pairApi'
import { RSVP_POLL_MS } from '@/hooks/useRsvpSync'
import {
  PairError,
  type PairApi,
  type PairPlayer,
  type PairPlayerRef,
  type PairResult,
  type PairRoster,
  type PairTeam,
  type PairTeamResult,
  type PairWithdrawResult,
} from '@/types/pairs'
import { toPairError } from '@/utils/pairErrors'

export const PENDING_TEAM_ID = 'pending-team'

interface Options {
  /** The player registering: the signed-in user's claimed player, or the demo's pick. */
  me: PairPlayerRef | null
  api?: PairApi
  pollMs?: number
}

const asPlayer = (p: PairPlayerRef, slot: 1 | 2): PairPlayer => ({ playerId: p.id, name: p.name, avatarUrl: p.avatarUrl ?? null, slot })

/** The roster as it will look once the server agrees. */
function optimistic(r: PairRoster, kind: 'register' | 'change' | 'withdraw', me: PairPlayerRef, partner?: PairPlayerRef): PairRoster {
  if (kind === 'register' && partner) {
    const team: PairTeam = { teamId: PENDING_TEAM_ID, createdAt: new Date().toISOString(), players: [asPlayer(me, 1), asPlayer(partner, 2)] }
    return { ...r, teams: [...r.teams, team], teamCount: r.teamCount + 1, myTeamId: PENDING_TEAM_ID }
  }
  if (kind === 'change' && partner) {
    const teams = r.teams.map((t) =>
      t.teamId !== r.myTeamId ? t : { ...t, players: t.players.map((p) => (p.playerId === me.id ? p : asPlayer(partner, p.slot))) },
    )
    return { ...r, teams }
  }
  const teams = r.teams.filter((t) => t.teamId !== r.myTeamId)
  return { ...r, teams, teamCount: Math.max(0, r.teamCount - 1), myTeamId: null }
}

/**
 * One Fixed Pairing Night's teams, polled every 30 s (the tables are sealed, so no Realtime), and
 * the three actions. Actions show on screen at once and roll back, then refetch, if the server
 * refuses. They never throw: they resolve to { ok, data | error } with a typed PairError.
 */
export function usePairRegistration(sessionDate: string | null, { me, api = pairApi, pollMs = RSVP_POLL_MS }: Options) {
  const [roster, setRoster] = useState<PairRoster | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<PairError | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<PairError | null>(null)
  const apiRef = useRef(api)
  apiRef.current = api
  const rosterRef = useRef(roster)
  rosterRef.current = roster
  const meId = me?.id ?? null

  // A read that began before a change finished (or for another night) could land after it and
  // undo it on screen. Any change bumps the epoch; a read from an older epoch is dropped.
  const epoch = useRef(0)
  const pending = useRef(false)
  // A withdraw waiting out its undo window (see withdrawWithUndo).
  const waiting = useRef<{ commit: () => Promise<void> } | null>(null)
  const dateRef = useRef(sessionDate)
  dateRef.current = sessionDate

  const refresh = useCallback(
    async (force = false) => {
      if (!sessionDate) return
      const startedIn = epoch.current
      try {
        const next = await apiRef.current.getRoster(sessionDate, meId)
        if (startedIn !== epoch.current || (!force && pending.current)) return
        setRoster(next)
        setError(null)
      } catch (e) {
        if (startedIn === epoch.current) setError(toPairError(e)) // keep showing the last good data
      } finally {
        if (startedIn === epoch.current) setLoading(false)
      }
    },
    [sessionDate, meId],
  )

  // A different night (or player): send any waiting withdraw now, then start over.
  useEffect(() => {
    void waiting.current?.commit()
    epoch.current += 1
    setRoster(null)
    setError(null)
    setActionError(null)
    setLoading(true)
    void refresh()
  }, [refresh])

  useEffect(() => {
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
    async <T,>(
      kind: 'register' | 'change' | 'withdraw',
      send: (date: string, asPlayerId: string) => Promise<T>,
      partner?: PairPlayerRef,
    ): Promise<PairResult<T>> => {
      const fail = (e: PairError): PairResult<T> => {
        setActionError(e)
        return { ok: false, error: e }
      }
      if (!me) return fail(new PairError('NO_PLAYER'))
      if (!sessionDate) return fail(new PairError('NOT_PAIR_NIGHT'))
      if (pending.current) return fail(new PairError('BUSY'))

      const before = rosterRef.current
      pending.current = true
      epoch.current += 1
      setBusy(true)
      setActionError(null)
      if (before) setRoster(optimistic(before, kind, me, partner))
      try {
        const data = await send(sessionDate, me.id)
        return { ok: true, data }
      } catch (e) {
        setRoster(before) // roll back
        return fail(toPairError(e))
      } finally {
        pending.current = false
        epoch.current += 1
        setBusy(false)
        void refresh(true) // swap the guess (or the rollback) for what the server has
      }
    },
    [me, sessionDate, refresh],
  )

  const register = useCallback(
    (partner: PairPlayerRef): Promise<PairResult<PairTeamResult>> => {
      const go = () =>
        run('register', (d, asPlayerId) => apiRef.current.register({ sessionDate: d, partnerId: partner.id, asPlayerId }), partner)
      // Registering again inside a withdraw's undo window: let the withdraw go first.
      const w = waiting.current
      return w ? w.commit().then(go) : go()
    },
    [run],
  )
  const changePartner = useCallback(
    (partner: PairPlayerRef): Promise<PairResult<PairTeamResult>> =>
      run('change', (d, asPlayerId) => apiRef.current.changePartner({ sessionDate: d, partnerId: partner.id, asPlayerId }), partner),
    [run],
  )
  const withdraw = useCallback(
    (): Promise<PairResult<PairWithdrawResult>> => run('withdraw', (d, asPlayerId) => apiRef.current.withdraw({ sessionDate: d, asPlayerId })),
    [run],
  )

  /**
   * Withdraws on screen now and tells the server after `delayMs`. Returns `undo`, which puts the
   * team back if called first (the server never heard, so it keeps its place). `onSettled`
   * reports the server's answer; a refusal rolls the screen back.
   */
  const withdrawWithUndo = useCallback(
    (opts: { delayMs?: number; onSettled?: (r: PairResult<PairWithdrawResult>) => void } = {}): PairResult<{ undo: () => boolean }> => {
      const fail = (e: PairError): PairResult<{ undo: () => boolean }> => {
        setActionError(e)
        return { ok: false, error: e }
      }
      const before = rosterRef.current
      if (!me) return fail(new PairError('NO_PLAYER'))
      if (!sessionDate) return fail(new PairError('NOT_PAIR_NIGHT'))
      if (pending.current) return fail(new PairError('BUSY'))
      if (!before?.myTeamId) return fail(new PairError('NO_TEAM'))

      const date = sessionDate
      const asPlayerId = me.id
      pending.current = true
      epoch.current += 1
      setActionError(null)
      setRoster(optimistic(before, 'withdraw', me))
      const restore = () => {
        if (dateRef.current === date) setRoster(before) // not over another night's list
      }
      const finish = () => {
        pending.current = false
        epoch.current += 1
      }

      let settled = false
      const commit = async () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        waiting.current = null
        setBusy(true)
        try {
          const data = await apiRef.current.withdraw({ sessionDate: date, asPlayerId })
          finish()
          opts.onSettled?.({ ok: true, data })
        } catch (e) {
          finish()
          restore()
          const error = toPairError(e)
          setActionError(error)
          opts.onSettled?.({ ok: false, error })
        } finally {
          setBusy(false)
          void refresh(true)
        }
      }
      const timer = setTimeout(() => void commit(), opts.delayMs ?? 5000)
      waiting.current = { commit }
      const undo = () => {
        if (settled) return false
        settled = true
        clearTimeout(timer)
        waiting.current = null
        finish()
        restore()
        void refresh(true)
        return true
      }
      return { ok: true, data: { undo } }
    },
    [me, sessionDate, refresh],
  )

  // Leaving the page (or this view) inside the undo window: send the withdraw now rather than lose it.
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') void waiting.current?.commit()
    }
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
      void waiting.current?.commit()
    }
  }, [])

  const myTeam = roster?.teams.find((t) => t.teamId === roster.myTeamId) ?? null

  return { roster, myTeam, loading, error, busy, actionError, refresh, register, changePartner, withdraw, withdrawWithUndo }
}
