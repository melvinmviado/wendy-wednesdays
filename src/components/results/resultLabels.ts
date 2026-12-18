// Display labels shared by the Results cards. Results count courts 1..N from the top court; the
// court board uses the gym's own court numbers, so the labels say which system they use.

export const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${suffix}`
}

/** "Court 1 (top)" for the top court, "Court 3" otherwise. */
export const resultCourtLabel = (courtNumber: number) => (courtNumber === 1 ? 'Court 1 (top)' : `Court ${courtNumber}`)

/** Medal colours for overall places 1-3, a neutral chip after that. */
export const medalChip = (place: number) =>
  place === 1 ? 'bg-gold text-ground' : place === 2 ? 'bg-silver text-ground' : place === 3 ? 'bg-bronze text-ground' : 'bg-raised text-ink-soft'

/** The team's points once when both partners share them (the usual case), else null. */
export const sharedPoints = (players: { points: number }[]): number | null =>
  players.length > 0 && players.every((p) => p.points === players[0].points) ? players[0].points : null
