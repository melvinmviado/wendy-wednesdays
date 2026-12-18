import type { PlayerScore } from '../../types/leaderboard'

/** A name as typed, tidied for saving: trimmed, with runs of spaces collapsed to one. */
export const tidyPlayerName = (name: string): string => name.trim().replace(/\s+/g, ' ')

/** The comparison key for "same name": tidied and lower-cased. Stricter than the database's lower(btrim(name)). */
export const playerNameKey = (name: string): string => tidyPlayerName(name).toLowerCase()

/** The first player in `list` with the same name as `name` (ignoring case and spacing), other than `exceptId`. */
export function findNamesake(name: string, list: readonly PlayerScore[], exceptId = ''): PlayerScore | undefined {
  const key = playerNameKey(name)
  if (!key) return undefined
  return list.find((p) => p.id !== exceptId && playerNameKey(p.name) === key)
}
