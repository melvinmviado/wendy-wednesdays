import { useCallback, useEffect, useRef, useState } from 'react'
import {
  approveClaim,
  claimErrorMessage,
  fetchLinkedPlayers,
  fetchPendingClaims,
  isClaimsUnavailable,
  rejectClaim,
  unlinkPlayer,
} from '../data/claims'
import type { LinkedPlayer, PendingClaim } from '../types/claims'

/** While the admin area is open, the queue is re-read this often (and whenever the window regains focus). */
export const CLAIMS_REFRESH_MS = 3 * 60_000

export type ClaimActionResult = { ok: true } | { ok: false; message: string }

/**
 * Admin side of claims: pending requests, linked players, and the three actions.
 * `enabled` should be true only for admins on a configured database (false = demo or not an admin).
 */
export function useClaimQueue(enabled: boolean, refreshMs: number = CLAIMS_REFRESH_MS) {
  const [requests, setRequests] = useState<PendingClaim[]>([])
  const [linked, setLinked] = useState<LinkedPlayer[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  // A read has succeeded: a later failed refresh then keeps the lists and only warns
  const [loaded, setLoaded] = useState(false)
  const alive = useRef(true)
  // Only the latest read may write the lists (an older one could bring back a handled request)
  const seq = useRef(0)
  const inFlight = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const reload = useCallback(async () => {
    if (!enabled) return
    const mine = ++seq.current
    inFlight.current = true
    setLoading(true)
    setError(null)
    try {
      const [r, l] = await Promise.all([fetchPendingClaims(), fetchLinkedPlayers()])
      if (!alive.current || mine !== seq.current) return
      setRequests(r)
      setLinked(l)
      setLoaded(true)
    } catch (e) {
      if (!alive.current || mine !== seq.current) return
      if (isClaimsUnavailable(e)) setUnavailable(true)
      else setError(claimErrorMessage(e))
    } finally {
      if (alive.current && mine === seq.current) {
        inFlight.current = false
        setLoading(false)
      }
    }
  }, [enabled])

  useEffect(() => {
    void reload()
  }, [reload])

  // New requests arrive without anyone here acting: re-read on focus and on a slow timer while visible.
  useEffect(() => {
    if (!enabled || unavailable) return
    // Focus and visibilitychange both fire on return to the tab: one read is enough
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && !inFlight.current) void reload()
    }
    const id = setInterval(refreshIfVisible, refreshMs)
    window.addEventListener('focus', refreshIfVisible)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', refreshIfVisible)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [enabled, unavailable, reload, refreshMs])

  /** Runs an action, drops what it settled from the list at once, then re-reads. Busy until the re-read lands. */
  const run = useCallback(
    async (id: string, action: () => Promise<void>, settle: () => void): Promise<ClaimActionResult> => {
      setBusyId(id)
      setActionError(null)
      let result: ClaimActionResult
      try {
        await action()
        result = { ok: true }
        if (alive.current) settle()
      } catch (e) {
        result = { ok: false, message: claimErrorMessage(e) }
        if (alive.current) setActionError(result.message)
      }
      await reload() // also corrects the list if someone else handled the request first
      if (alive.current) setBusyId(null)
      return result
    },
    [reload],
  )

  const approve = (id: string) => {
    const playerId = requests.find((r) => r.id === id)?.playerId
    // Approving one request declines the others for the same player.
    return run(id, () => approveClaim(id), () => setRequests((list) => list.filter((r) => r.id !== id && r.playerId !== playerId)))
  }
  const reject = (id: string) => run(id, () => rejectClaim(id), () => setRequests((list) => list.filter((r) => r.id !== id)))
  const unlink = (playerId: string) =>
    run(playerId, () => unlinkPlayer(playerId), () => setLinked((list) => list.filter((p) => p.playerId !== playerId)))

  return { enabled, requests, linked, loading, loaded, error, actionError, busyId, unavailable, reload, approve, reject, unlink }
}

export type ClaimQueue = ReturnType<typeof useClaimQueue>
