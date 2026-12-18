import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pairApi } from '@/data/pairApi'
import type { PairApi, PairError, PairNight } from '@/types/pairs'
import { toPairError } from '@/utils/pairErrors'
import { getHolidayBreak, getVisiblePairNights, type HolidayBreak } from '@/utils/pairNights'

export const PAIR_NIGHTS_REFRESH_MS = 60_000
/** Fired on window after an admin saves a night or changes its teams: every instance refetches. */
export const PAIR_NIGHTS_CHANGED = 'pair-nights-changed'
const NONE: PairNight[] = []

export interface PairNightsState {
  nights: PairNight[]
  /** Fixed Pairing Nights that get a tab right now (none = no tab). */
  visibleNights: PairNight[]
  holidayBreak: HolidayBreak | null
  /** Server-corrected clock, moved on every refresh. */
  now: Date
  loading: boolean
  error: PairError | null
  refresh: () => Promise<void>
}

/**
 * The per-night overrides (get_pair_nights): loaded once, then every minute while the tab is
 * visible and whenever it regains focus. The clock is corrected to the server's, and the same tick
 * moves it, so the tab and banner go away on their own when the last night ends. With the
 * migration not applied (UNAVAILABLE) everything stays empty and nothing is shown.
 */
export function usePairNights(api: PairApi = pairApi, refreshMs: number = PAIR_NIGHTS_REFRESH_MS): PairNightsState {
  const [nights, setNights] = useState<PairNight[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<PairError | null>(null)
  const [offset, setOffset] = useState(0) // server clock minus this device's clock, in ms
  const [tick, setTick] = useState(() => Date.now())
  const apiRef = useRef(api)
  apiRef.current = api
  const latest = useRef(0) // a slower, older read must not overwrite a newer one

  const refresh = useCallback(async () => {
    const mine = ++latest.current
    const t0 = Date.now()
    try {
      const snap = await apiRef.current.getNights()
      const t1 = Date.now()
      if (mine !== latest.current) return
      setOffset(snap.nights.length > 0 ? snap.serverNow.getTime() - (t0 + t1) / 2 : 0)
      setTick(t1)
      // Same nights as last time (the usual 60 s poll): keep the old array so nothing downstream re-renders for it
      setNights((prev) => (JSON.stringify(prev) === JSON.stringify(snap.nights) ? prev : snap.nights))
      setError(null)
    } catch (e) {
      if (mine === latest.current) setError(toPairError(e)) // keep showing the last good data
    } finally {
      if (mine === latest.current) setLoading(false)
    }
  }, [])

  const unavailable = error?.code === 'UNAVAILABLE'

  useEffect(() => {
    void refresh()
    const onChanged = () => void refresh()
    window.addEventListener(PAIR_NIGHTS_CHANGED, onChanged)
    return () => window.removeEventListener(PAIR_NIGHTS_CHANGED, onChanged)
  }, [refresh])

  // The clock keeps ticking even when pair nights are unavailable: Setup and Courts read `now` from here
  useEffect(() => {
    const step = () => {
      setTick(Date.now())
      if (!unavailable && document.visibilityState === 'visible') void refresh()
    }
    const id = setInterval(step, refreshMs)
    const onVisible = () => {
      if (document.visibilityState === 'visible') step()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [refresh, refreshMs, unavailable])

  const now = useMemo(() => new Date(tick + offset), [tick, offset])
  const shown = unavailable ? NONE : nights
  const visibleNights = useMemo(() => getVisiblePairNights(shown, now), [shown, now])
  const holidayBreak = useMemo(() => getHolidayBreak(shown, now), [shown, now])

  return { nights: shown, visibleNights, holidayBreak, now, loading, error, refresh }
}
