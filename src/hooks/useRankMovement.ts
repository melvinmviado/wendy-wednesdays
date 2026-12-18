import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { isSupabaseConfigured } from '../lib/supabase'
import { getScoresVersion, loadAttendedScores, subscribeScores, type AttendedScore } from '../data/scores'
import type { PlayerScore } from '../types/leaderboard'
import { getRankMovement, type RankMovement } from '../utils/ranking'

const NONE: Map<string, RankMovement> = new Map()

/**
 * Every attended score (shared cache, src/data/scores.ts), loaded at mount in parallel with the
 * standings rather than after them, and re-read when the scores are invalidated. null until the
 * first answer, when the database isn't configured, or when the load fails (decorative data).
 */
export function useAttendedScores(): AttendedScore[] | null {
  const [rows, setRows] = useState<AttendedScore[] | null>(null)
  const scoresVersion = useSyncExternalStore(subscribeScores, getScoresVersion)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let cancelled = false
    loadAttendedScores()
      .then((r) => !cancelled && setRows(r))
      .catch(() => !cancelled && setRows(null))
    return () => {
      cancelled = true
    }
  }, [scoresVersion])

  return rows
}

/** Highest week with an attended score, or null (no data yet, demo mode). */
export const latestWeekOf = (rows: AttendedScore[] | null): number | null => {
  const latest = Math.max(0, ...(rows ?? []).map((r) => r.weekNumber))
  return latest > 0 ? latest : null
}

/**
 * Rank movement (latest played week vs the one before) per player id. Empty when the database
 * isn't available, the fetch fails, or only one week has been played (no indicators in Week 1).
 * Pass the rows from useAttendedScores; a new roster array (every refresh) only recomputes.
 */
export function useRankMovement(players: PlayerScore[], rows: AttendedScore[] | null): Map<string, RankMovement> {
  return useMemo(() => {
    if (!rows || players.length === 0) return NONE
    const scores = rows.map((r) => ({ playerId: r.playerId, weekNumber: r.weekNumber, attended: true, points: r.points }))
    const latest = Math.max(0, ...scores.map((s) => s.weekNumber))
    const hasHistory = scores.some((s) => s.weekNumber < latest)
    return hasHistory ? new Map(getRankMovement(players, scores).map((m) => [m.playerId, m])) : NONE
  }, [players, rows])
}
