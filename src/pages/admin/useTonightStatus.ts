import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { loadAttendedScores } from '../../data/scores'
import { useEventSettings } from '../../hooks/useEventSettings'
import { usePairNights } from '../../hooks/usePairNights'
import { useRsvp } from '../../hooks/useRsvp'
import { courtAssignmentsApi, type BoardState } from '../../lib/courtSettings'
import { errorMessage } from '../../utils/errorMessage'
import type { TonightInput } from './tonightStatus'

/** The board's status for a date, re-read when the date changes and when the window regains focus. */
function useBoardState(sessionDate: string | null): TonightInput['board'] {
  const [board, setBoard] = useState<TonightInput['board']>({ loading: false, error: null, state: null })
  useEffect(() => {
    if (!sessionDate) {
      setBoard({ loading: false, error: null, state: null })
      return
    }
    let alive = true
    const load = async (first: boolean) => {
      if (first) setBoard({ loading: true, error: null, state: null })
      const res = await courtAssignmentsApi.load(sessionDate)
      if (!alive) return
      if (res.ok) setBoard({ loading: false, error: null, state: (res.data.meta?.state ?? 'none') as BoardState })
      else setBoard({ loading: false, error: res.error.message, state: null })
    }
    void load(true)
    const onFocus = () => void load(false)
    window.addEventListener('focus', onFocus)
    return () => {
      alive = false
      window.removeEventListener('focus', onFocus)
    }
  }, [sessionDate])
  return board
}

/** The recorded week numbers, from the shared score loader (database only). */
function useRecordedWeeks(available: boolean): TonightInput['results'] {
  const [results, setResults] = useState<TonightInput['results']>({ available, loading: available, error: null, weeks: [] })
  useEffect(() => {
    if (!available) {
      setResults({ available: false, loading: false, error: null, weeks: [] })
      return
    }
    let alive = true
    loadAttendedScores().then(
      (rows) => alive && setResults({ available: true, loading: false, error: null, weeks: rows.map((r) => r.weekNumber) }),
      (e: unknown) => alive && setResults({ available: true, loading: false, error: errorMessage(e, "Couldn't load results."), weeks: [] }),
    )
    return () => {
      alive = false
    }
  }, [available])
  return results
}

/**
 * Everything the dashboard's "At a glance" strip and card badges show, from the existing hooks and
 * read APIs only: the RSVP session, Fixed Pairing Nights, the court board state and recorded weeks.
 * Each part loads on its own, so one slow or failing part never holds up the others.
 */
export function useTonightStatus(): TonightInput {
  const { isConfigured } = useAuth()
  const { settings } = useEventSettings()
  const rsvp = useRsvp({ isAdmin: true, settings }) // the dashboard is already behind the admin guard
  const pairs = usePairNights()
  const pairUnavailable = pairs.error?.code === 'UNAVAILABLE'
  const isPairNight = pairs.nights.some((n) => n.format === 'fixed_pairs' && n.sessionDate === rsvp.sessionDate)
  // No board on a pair night, and none to ask about until the pair nights have loaded.
  const board = useBoardState(pairs.loading || isPairNight ? null : (rsvp.sessionDate ?? null))
  const results = useRecordedWeeks(isConfigured)

  return {
    now: rsvp.now ?? new Date(),
    rsvp: {
      loading: rsvp.loading,
      unavailable: rsvp.unavailable,
      error: rsvp.error ? rsvp.error.message : null,
      sessionDate: rsvp.sessionDate ?? null,
      phase: rsvp.phase ?? null,
      inCount: rsvp.inCount ?? 0,
      waitlistCount: rsvp.waitlistCount ?? 0,
      capacity: rsvp.capacity ?? null,
      cutoffAt: rsvp.cutoffAt ?? null,
    },
    pairNights: { loading: pairs.loading, error: pairs.error && !pairUnavailable ? pairs.error.message : null, nights: pairs.nights },
    board: { ...board, loading: board.loading || (!isPairNight && (pairs.loading || rsvp.loading)) },
    results,
  }
}
