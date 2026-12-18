import { useCallback, useEffect, useRef, useState } from 'react'
import { isSupabaseConfigured } from '@/lib/supabase'
import { fetchWeeklyResults } from '@/data/weeklyResults'
import { loadWeekPlacements } from '@/data/weekEntry'
import { SEASON_WEEKS, type RecordedWeeks } from '@/utils/weekEntryHelpers'

/**
 * Which season weeks already have results, with their attended count and played_on date.
 * With a database: the shared attended-scores load plus the weeks table (fetchWeeklyResults).
 * Demo mode: each week's stored rows (no dates there).
 */
export async function loadRecordedWeeks(): Promise<RecordedWeeks> {
  const map: RecordedWeeks = new Map()
  if (isSupabaseConfigured) {
    for (const r of await fetchWeeklyResults()) map.set(r.weekNumber, { count: r.attendeeCount, playedOn: r.playedOn })
    return map
  }
  const weeks = await Promise.all(SEASON_WEEKS.map((w) => loadWeekPlacements(w)))
  weeks.forEach((rows, i) => map.set(SEASON_WEEKS[i], { count: rows.length, playedOn: null }))
  return map
}

/** loaded turns true after the first attempt, even a failed one (the screen then opens Week 1). */
export function useRecordedWeeks() {
  const [weeks, setWeeks] = useState<RecordedWeeks>(() => new Map())
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const seq = useRef(0)

  const refresh = useCallback(async () => {
    const mine = ++seq.current
    try {
      const next = await loadRecordedWeeks()
      if (mine !== seq.current) return
      setWeeks(next)
      setFailed(false)
    } catch {
      if (mine === seq.current) setFailed(true)
    } finally {
      if (mine === seq.current) setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { weeks, loaded, failed, refresh }
}
