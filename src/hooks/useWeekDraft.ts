import { useCallback, useEffect, useState } from 'react'
import type { CourtData } from '@/types/leaderboard'
import { clearDraft, readDraft, writeDraft, type WeekDraft } from '@/utils/weekDraft'
import { placementKey } from '@/utils/weekEntryHelpers'

interface UseWeekDraftArgs {
  week: number
  /** The board shows this week as loaded (not loading, not failed): only then is it written. */
  ready: boolean
  courts: CourtData[]
  isDirty: boolean
}

/**
 * Keeps the active week's unsaved seating in localStorage while it differs from what was loaded,
 * offers it back when the week is opened again, and warns before the page unloads while dirty.
 * While an offer is open and the board is untouched nothing is written, so the stored draft
 * survives until the admin chooses. Editing the board instead declines the offer: the new seating
 * then replaces the old draft, so tonight's entry is never left unprotected.
 */
export function useWeekDraft({ week, ready, courts, isDirty }: UseWeekDraftArgs) {
  const [offer, setOffer] = useState<WeekDraft | null>(null)

  useEffect(() => {
    if (offer && isDirty) setOffer(null)
  }, [offer, isDirty])

  useEffect(() => {
    if (!ready || offer) return
    if (isDirty) writeDraft(week, courts)
    else clearDraft(week)
  }, [ready, offer, isDirty, week, courts])

  useEffect(() => {
    if (!isDirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = '' // still needed by some browsers to show the prompt
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isDirty])

  /** After a week loads: offer its stored draft if it differs from the saved seating. */
  const check = useCallback((w: number, loaded: CourtData[]) => {
    const d = readDraft(w)
    if (d && placementKey(d.courts) !== placementKey(loaded)) {
      setOffer(d)
      return
    }
    if (d) clearDraft(w)
    setOffer(null)
  }, [])

  /** Hide the offer without touching storage (another week is loading). */
  const hide = useCallback(() => setOffer(null), [])

  /** Accept the offer: returns the stored courts. The board then differs from the saved seating, so it is written again. */
  const take = (): CourtData[] | null => {
    const courtsToRestore = offer?.courts ?? null
    setOffer(null)
    return courtsToRestore
  }

  const discard = () => {
    if (offer) clearDraft(offer.week)
    setOffer(null)
  }

  return { offer, check, hide, take, discard }
}
