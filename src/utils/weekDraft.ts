import type { CourtData } from '@/types/leaderboard'

/**
 * Unsaved weekly-entry seating, kept per week in this browser's localStorage so a reload, a
 * discarded phone tab or a stray link doesn't lose a night's entry. Cleared after a successful
 * save or when the admin discards it.
 */
export interface WeekDraft {
  week: number
  courts: CourtData[]
  /** Epoch ms of the last change. */
  savedAt: number
}

export const draftKey = (week: number) => `wendy_week_draft_w${week}`

const isSlot = (s: unknown): boolean => {
  if (typeof s !== 'object' || s === null) return false
  const o = s as Record<string, unknown>
  return (
    typeof o.slotId === 'string' &&
    (o.teamPlace === 1 || o.teamPlace === 2) &&
    (o.playerIndex === 1 || o.playerIndex === 2) &&
    (o.playerId === null || typeof o.playerId === 'string') &&
    typeof o.points === 'number'
  )
}

const isCourts = (v: unknown): v is CourtData[] =>
  Array.isArray(v) &&
  v.every((c) => {
    if (typeof c !== 'object' || c === null) return false
    const o = c as Record<string, unknown>
    return (
      typeof o.courtNumber === 'number' &&
      typeof o.firstPlacePoints === 'number' &&
      typeof o.secondPlacePoints === 'number' &&
      Array.isArray(o.slots) &&
      o.slots.length === 4 &&
      o.slots.every(isSlot)
    )
  })

/** The stored draft for a week, or null when there is none or it can't be read. */
export function readDraft(week: number): WeekDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(week))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WeekDraft>
    if (parsed.week !== week || typeof parsed.savedAt !== 'number' || !isCourts(parsed.courts)) return null
    return { week, courts: parsed.courts, savedAt: parsed.savedAt }
  } catch {
    return null
  }
}

/** Store the week's seating. Storage errors (private mode, quota) are ignored: the draft is a convenience. */
export function writeDraft(week: number, courts: CourtData[], now: number = Date.now()): void {
  try {
    localStorage.setItem(draftKey(week), JSON.stringify({ week, courts, savedAt: now } satisfies WeekDraft))
  } catch {
    // ignore
  }
}

export function clearDraft(week: number): void {
  try {
    localStorage.removeItem(draftKey(week))
  } catch {
    // ignore
  }
}

/** "Wed 9:41 PM" in the viewer's zone: when the draft was last changed on this device. */
export const formatDraftTime = (savedAt: number): string =>
  new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(savedAt))
