import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CourtData, PlayerScore } from '@/types/leaderboard'
import { getSeatedPlayerIds, moveOrSwapPlayers, seatPlayer, unseatPlayer } from '@/utils/weeklyEntry'
import { findPlayerSeat, findSlot, swapCourtTeams, type SlotPosition } from '@/utils/weekEntryHelpers'

/** Shown for a seated player who isn't on the roster (archived, or the roster hasn't loaded yet). */
export const UNKNOWN_PLAYER = 'Archived player'

/** What a removal needs to be undone. */
export interface Removal {
  playerId: string
  playerName: string
  slotId: string
  courtNumber: number
  before: CourtData[]
  after: CourtData[]
}

/**
 * The court board of the weekly-entry screen: who sits where, the points per team, and the two
 * tap selections (an empty slot targeted for the next roster tap, a seated slot picked to swap,
 * move or remove). Court placement is the only record of attendance. Confirms, loading and saving
 * live in useWeeklyEntry; everything here acts at once.
 */
export function useCourtBoard(roster: PlayerScore[]) {
  // Each court has 2 teams of 2 players: the 1st place team and the 2nd place team
  const [courts, setCourtsState] = useState<CourtData[]>([])
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null)
  const [pickedSlotId, setPickedSlotId] = useState<string | null>(null)
  // The latest board, also between a change and the next render (quick add seats after an await)
  const courtsRef = useRef(courts)

  const setCourts = useCallback((next: CourtData[] | ((prev: CourtData[]) => CourtData[])) => {
    const value = typeof next === 'function' ? next(courtsRef.current) : next
    courtsRef.current = value
    setCourtsState(value)
  }, [])

  const clearSelection = () => {
    setSelectedSlotId(null)
    setPickedSlotId(null)
  }

  /** Replace the whole board (a week was loaded, or failed to load). Stable across renders. */
  const replaceCourts = useCallback((next: CourtData[]) => {
    setCourts(next)
    setSelectedSlotId(null)
    setPickedSlotId(null)
  }, [setCourts])

  // Fill in names for players seated before the roster arrived
  useEffect(() => {
    setCourts((prev) => {
      let changed = false
      const next = prev.map((c) => ({
        ...c,
        slots: c.slots.map((s) => {
          if (!s.playerId || s.playerName !== UNKNOWN_PLAYER) return s
          const p = roster.find((x) => x.id === s.playerId)
          if (!p) return s
          changed = true
          return { ...s, playerName: p.name }
        }),
      }))
      return changed ? next : prev
    })
  }, [roster, setCourts])

  // Court placement is the single source of truth for attendance (derived, never duplicated)
  const attendedPlayerIds = useMemo(() => getSeatedPlayerIds(courts), [courts])

  // Next available slot in finishing order: Court 1 1st place team (partner 1, partner 2), then its
  // 2nd place team, then Court 2, ...
  const nextEmptySlot = useMemo(() => {
    for (const court of courts) {
      for (const slot of court.slots) {
        if (!slot.playerId) return { courtNumber: court.courtNumber, slotId: slot.slotId }
      }
    }
    return null
  }, [courts])

  /** Seat everyone on the roster in order (replaces the current placement; the caller confirms). */
  const seatAll = () => replaceCourts(roster.reduce((acc, p) => seatPlayer(acc, p), [] as CourtData[]))

  /**
   * Seat a player in `targetSlotId` if it is empty, else the next open slot (adds a court when every
   * slot is full). Returns where they landed, or null if they were already seated.
   */
  const seat = (player: Pick<PlayerScore, 'id' | 'name'>, targetSlotId: string | null = null): SlotPosition | null => {
    if (findPlayerSeat(courtsRef.current, player.id)) return null
    const next = seatPlayer(courtsRef.current, player, targetSlotId)
    setCourts(next)
    clearSelection()
    return findPlayerSeat(next, player.id)
  }

  // Tap a court slot. Seated: pick it (then tap another seated slot to swap, or an empty slot to
  // move). Empty: move the picked player there, or target it for the next roster tap.
  const handleSlotTap = (slotId: string) => {
    const slot = courts.flatMap((c) => c.slots).find((s) => s.slotId === slotId)
    if (!slot) return
    if (pickedSlotId) {
      if (pickedSlotId !== slotId) setCourts((prev) => moveOrSwapPlayers(prev, pickedSlotId, slotId))
      setPickedSlotId(null)
      return
    }
    if (slot.playerId) {
      setPickedSlotId(slotId)
      setSelectedSlotId(null)
    } else {
      setSelectedSlotId((cur) => (cur === slotId ? null : slotId))
    }
  }

  /** Remove a player from their slot (absent unless re-seated). Returns what undoRemove needs. */
  const removeFromSlot = (slotId: string): Removal | null => {
    const before = courtsRef.current
    const slot = before.flatMap((c) => c.slots).find((s) => s.slotId === slotId)
    const pos = findSlot(before, slotId)
    if (!slot?.playerId || !pos) return null
    const after = unseatPlayer(before, slot.playerId)
    setCourts(after)
    setPickedSlotId(null)
    return { playerId: slot.playerId, playerName: slot.playerName ?? UNKNOWN_PLAYER, slotId, courtNumber: pos.courtNumber, before, after }
  }

  /**
   * Put a removed player back. Nothing changed since: the exact board from before. Otherwise they
   * go back to their old slot if it is still open (else the next one), unless already re-seated.
   */
  const undoRemove = (r: Removal) => {
    if (courtsRef.current === r.after) {
      setCourts(r.before)
      return
    }
    if (findPlayerSeat(courtsRef.current, r.playerId)) return
    setCourts((prev) => seatPlayer(prev, { id: r.playerId, name: r.playerName }, r.slotId))
  }

  /** Set a team's points (both partners share the place). Never below 0. */
  const setTeamPoints = (courtNum: number, teamPlace: 1 | 2, points: number) => {
    const newPts = Math.max(0, Math.round(points))
    setCourts((prev) =>
      prev.map((court) => {
        if (court.courtNumber !== courtNum) return court
        const key = teamPlace === 1 ? 'firstPlacePoints' : 'secondPlacePoints'
        if (court[key] === newPts) return court
        return {
          ...court,
          [key]: newPts,
          slots: court.slots.map((s) => (s.teamPlace === teamPlace ? { ...s, points: newPts } : s)),
        }
      })
    )
  }

  // Adjust points for a whole team by a step
  const handleAdjustTeamPoints = (courtNum: number, teamPlace: 1 | 2, delta: number) => {
    const court = courtsRef.current.find((c) => c.courtNumber === courtNum)
    if (!court) return
    setTeamPoints(courtNum, teamPlace, (teamPlace === 1 ? court.firstPlacePoints : court.secondPlacePoints) + delta)
  }

  /** Swap a court's 1st and 2nd place teams; points stay with the places. */
  const swapTeams = (courtNum: number) => {
    setCourts((prev) => swapCourtTeams(prev, courtNum))
    clearSelection()
  }

  /** Send everyone back to the bench (courts and their points stay; the caller confirms). */
  const resetSeating = () => {
    setCourts((prev) => prev.map((c) => ({ ...c, slots: c.slots.map((s) => ({ ...s, playerId: null, playerName: null })) })))
    clearSelection()
  }

  return {
    courts,
    replaceCourts,
    selectedSlotId,
    setSelectedSlotId,
    pickedSlotId,
    attendedPlayerIds,
    nextEmptySlot,
    seat,
    seatAll,
    handleSlotTap,
    removeFromSlot,
    undoRemove,
    setTeamPoints,
    handleAdjustTeamPoints,
    swapTeams,
    resetSeating,
  }
}
