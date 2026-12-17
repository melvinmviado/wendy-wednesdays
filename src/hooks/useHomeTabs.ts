import { useEffect, useMemo, useState } from 'react'
import { ClipboardList, Handshake, Trophy, type LucideIcon } from 'lucide-react'

export type HomeView = 'leaderboard' | 'weekly-results' | 'fixed-pairs'

const BASE: [HomeView, LucideIcon, string][] = [
  ['leaderboard', Trophy, 'Leaderboard'],
  ['weekly-results', ClipboardList, 'Results'],
]
const WITH_PAIRS: [HomeView, LucideIcon, string][] = [...BASE, ['fixed-pairs', Handshake, 'Fixed Pairing']]

/**
 * The home page tabs, held in state (not the URL). "Fixed Pairing" is only there while a Fixed
 * Pairing Night is visible; if it goes away while selected, the leaderboard takes over.
 */
export function useHomeTabs(showPairs: boolean) {
  const [view, setView] = useState<HomeView>('leaderboard')
  const tabs = useMemo(() => (showPairs ? WITH_PAIRS : BASE), [showPairs])

  useEffect(() => {
    if (!showPairs && view === 'fixed-pairs') setView('leaderboard')
  }, [showPairs, view])

  return { tabs, view: !showPairs && view === 'fixed-pairs' ? 'leaderboard' : view, setView }
}
