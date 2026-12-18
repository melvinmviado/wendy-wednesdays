import type { AttendedScore } from '../../data/scores'
import type { PlayerScore } from '../../types/leaderboard'
import { rankLabel, rankPlayers } from '../../utils/ranking'

// Client-side CSV of data the app already loads: names and numbers only (no ids, emails or accounts).

type Cell = string | number

/** One CSV field: quoted when needed, and a leading = + - @ is defused so a spreadsheet won't run it as a formula. */
export function csvCell(value: Cell): string {
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (rows: Cell[][]): string => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'

/** Rank (T2 for ties, as on the leaderboard), player, points, weeks played: in leaderboard order. */
export function standingsCsv(players: PlayerScore[]): string {
  return toCsv([
    ['Rank', 'Player', 'Points', 'Weeks played'],
    ...rankPlayers(players).map((p) => [rankLabel(p.rank, p.tied), p.name, p.totalPoints, p.weeksPlayed]),
  ])
}

/** One row per player per recorded week: week, court, place (1 = winners), player, points. */
export function resultsCsv(scores: AttendedScore[]): string {
  const sorted = [...scores].sort(
    (a, b) =>
      a.weekNumber - b.weekNumber ||
      (a.courtNumber ?? 99) - (b.courtNumber ?? 99) ||
      (a.finishOrder ?? 9) - (b.finishOrder ?? 9) ||
      (a.playerName ?? '').localeCompare(b.playerName ?? ''),
  )
  return toCsv([
    ['Week', 'Court', 'Place', 'Player', 'Points'],
    ...sorted.map((s) => [s.weekNumber, s.courtNumber ?? '', s.finishOrder ?? '', s.playerName ?? 'Unknown', s.points]),
  ])
}

/** Saves `csv` as a file through a temporary link (no dependency). */
export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
