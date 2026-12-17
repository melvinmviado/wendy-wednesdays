import { useCallback } from 'react'
import { pairApi } from '@/data/pairApi'
import type { PairApi, PairNightInput, PairResult } from '@/types/pairs'
import { toPairError } from '@/utils/pairErrors'
import { PAIR_NIGHTS_CHANGED, usePairNights } from './usePairNights'

/**
 * The nights for the admin panel (everything get_pair_nights returns: upcoming, and those that
 * ended in the last 30 days), plus `save`. A save refetches here, then tells every other
 * usePairNights on the page (the tab, the banner, the RSVP bar) to refetch too.
 */
export function usePairNightsAdmin(api: PairApi = pairApi) {
  const state = usePairNights(api)
  const { refresh } = state

  const save = useCallback(
    async (input: PairNightInput, isNew: boolean): Promise<PairResult<void>> => {
      try {
        await api.saveNight(input, { isNew })
      } catch (e) {
        return { ok: false, error: toPairError(e) }
      }
      await refresh()
      window.dispatchEvent(new Event(PAIR_NIGHTS_CHANGED))
      return { ok: true, data: undefined }
    },
    [api, refresh],
  )

  return { ...state, save }
}
