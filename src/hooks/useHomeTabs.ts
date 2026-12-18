import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ClipboardList, Handshake, Trophy } from 'lucide-react'
import type { TabItem } from '@/components/ui/Tabs'
import type { PairNightsState } from '@/hooks/usePairNights'
import type { HolidayBreak } from '@/utils/pairNights'
import { parseSeasonWeek } from '@/utils/playerStats'
import { localDateInZone } from '@/lib/datetime'
import { SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'

export type HomeView = 'leaderboard' | 'weekly-results' | 'fixed-pairs'

/** The `?tab=` value of each view; the leaderboard is the bare `/`. */
const PARAM: Record<HomeView, string | null> = { leaderboard: null, 'weekly-results': 'results', 'fixed-pairs': 'pairs' }
const FROM_PARAM: Record<string, HomeView> = { results: 'weekly-results', pairs: 'fixed-pairs' }

const BASE: TabItem<HomeView>[] = [
  { value: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { value: 'weekly-results', label: 'Results', icon: ClipboardList },
]
const WITH_PAIRS: TabItem<HomeView>[] = [...BASE, { value: 'fixed-pairs', label: 'Fixed Pairing', icon: Handshake }]

/** What the last visit knew, so the tab and the holiday banner are there on first paint (PF-02, PF-04). */
export const HOME_SNAPSHOT_KEY = 'wendy_home_pairs_snapshot'
interface Snapshot {
  /** Epoch ms when the last visible Fixed Pairing Night ends; null = no tab. */
  pairsUntil: number | null
  holidayBreak: HolidayBreak | null
}

function readSnapshot(): { pairsTab: boolean; holidayBreak: HolidayBreak | null } {
  try {
    const s = JSON.parse(localStorage.getItem(HOME_SNAPSHOT_KEY) ?? 'null') as Snapshot | null
    if (!s) return { pairsTab: false, holidayBreak: null }
    const today = localDateInZone(new Date(), SESSION_TIME_ZONE) // resumesOn is a Toronto date
    // Something that is over by date never comes back from the snapshot
    const holidayBreak = s.holidayBreak && s.holidayBreak.resumesOn > today ? s.holidayBreak : null
    return { pairsTab: typeof s.pairsUntil === 'number' && s.pairsUntil > Date.now(), holidayBreak }
  } catch {
    return { pairsTab: false, holidayBreak: null }
  }
}

export interface OpenOptions {
  /** Results only: the week to open. */
  week?: number
}

/**
 * The home tabs, kept in the URL (`/?tab=results&week=3`, `/?tab=pairs`) so refresh, Back and shared
 * links work. Tab clicks replace the entry; `open` (a jump from the banner or the stats dialog)
 * pushes one and asks for focus on the new panel's heading. "Fixed Pairing" is there only while a
 * Fixed Pairing Night is visible; while the nights load, the last visit's answer is used.
 */
export function useHomeTabs(pairs: Pick<PairNightsState, 'loading' | 'visibleNights' | 'holidayBreak'>) {
  const [params, setParams] = useSearchParams()
  const [snapshot] = useState(readSnapshot)
  const [focusToken, setFocusToken] = useState(0)

  const requested = FROM_PARAM[params.get('tab') ?? ''] ?? 'leaderboard'
  const live = pairs.visibleNights.length > 0
  const pairsUntil = live ? Math.max(...pairs.visibleNights.map((n) => n.eventEndAt.getTime())) : null
  // While loading, a deep link to the pairs tab keeps it (the panel shows a loading line)
  const showPairs = pairs.loading ? snapshot.pairsTab || requested === 'fixed-pairs' : live
  const holidayBreak = pairs.loading ? snapshot.holidayBreak : pairs.holidayBreak
  const tabs = useMemo(() => (showPairs ? WITH_PAIRS : BASE), [showPairs])
  const view: HomeView = requested === 'fixed-pairs' && !showPairs ? 'leaderboard' : requested

  useEffect(() => {
    if (pairs.loading) return
    try {
      const snap: Snapshot = { pairsUntil, holidayBreak: pairs.holidayBreak }
      localStorage.setItem(HOME_SNAPSHOT_KEY, JSON.stringify(snap))
    } catch {
      // storage full or blocked: the snapshot is only a first-paint hint
    }
  }, [pairs.loading, pairsUntil, pairs.holidayBreak])

  // The pairs tab went away (the break ended): drop it from the URL too.
  useEffect(() => {
    if (!pairs.loading && !live && requested === 'fixed-pairs') {
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        next.delete('tab')
        return next
      }, { replace: true })
    }
  }, [pairs.loading, live, requested, setParams])

  const go = useCallback(
    (next: HomeView, week: number | undefined, replace: boolean) => {
      setParams(() => {
        const q = new URLSearchParams()
        const tab = PARAM[next]
        if (tab) q.set('tab', tab)
        if (next === 'weekly-results' && week) q.set('week', String(week))
        return q
      }, { replace })
    },
    [setParams],
  )

  /** A tab click: same history entry, the default week. */
  const select = useCallback((next: HomeView) => go(next, undefined, true), [go])

  /** A jump from elsewhere on the page: a new history entry, and focus moves to the panel. */
  const open = useCallback(
    (next: HomeView, options: OpenOptions = {}) => {
      go(next, options.week, false)
      setFocusToken((t) => t + 1)
    },
    [go],
  )

  /** The results week pills: the URL follows the shown week (same history entry). */
  const showWeek = useCallback(
    (week: number) =>
      setParams((prev) => {
        const q = new URLSearchParams(prev)
        q.set('week', String(week))
        return q
      }, { replace: true }),
    [setParams],
  )

  return {
    tabs,
    view,
    select,
    open,
    resultsWeek: view === 'weekly-results' ? parseSeasonWeek(params.get('week')) : null,
    showWeek,
    focusToken,
    holidayBreak,
    /** The pairs tab is shown from the snapshot or a deep link and the nights aren't loaded yet. */
    pairsPending: pairs.loading && showPairs,
  }
}
