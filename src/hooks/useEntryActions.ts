import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlayerScore } from '@/types/leaderboard'
import type { ConfirmOptions } from '@/components/ui/useConfirm'
import type { ToastApi } from '@/hooks/useToasts'
import { createPlayer } from '@/data/players'
import { ordinal, SELECT_ALL_CONFIRM_OVER, type SlotPosition } from '@/utils/weekEntryHelpers'
import type { useCourtBoard } from './useCourtBoard'

export type Confirm = (options: ConfirmOptions) => Promise<boolean>

interface UseEntryActionsArgs {
  board: ReturnType<typeof useCourtBoard>
  roster: PlayerScore[]
  selectedWeek: number
  confirm: Confirm
  toast?: ToastApi['push']
  onAddNewPlayerToRoster: (newPlayer: PlayerScore) => void
}

const REMOVE_UNDO_MS = 8000
const QUICK_ADD_MESSAGE_MS = 4000

const placeText = (p: SlotPosition) => `Court ${p.courtNumber}, ${ordinal(p.teamPlace)} place`

/**
 * The weekly-entry board actions that talk back: seating announces where the player landed,
 * Remove offers Undo, Select All and Reset ask first, and quick add reports under its field.
 */
export function useEntryActions({ board, roster, selectedWeek, confirm, toast, onAddNewPlayerToRoster }: UseEntryActionsArgs) {
  const [announcement, setAnnouncement] = useState('')
  const [newPlayerName, setNewPlayerName] = useState('')
  const [quickAdding, setQuickAdding] = useState(false)
  const [quickAddStatus, setQuickAddStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Bumped whenever a week (re)loads: an Undo from before that belongs to another board
  const loadEpochRef = useRef(0)
  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const announceSeat = (name: string, at: SlotPosition | null) => {
    if (at) setAnnouncement(`${name}: ${placeText(at)}`)
  }

  const handleBenchPlayerTap = (player: PlayerScore) => announceSeat(player.name, board.seat(player, board.selectedSlotId))

  // Quick add a player to the roster and seat them at once (the targeted slot, if any)
  const handleQuickAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newPlayerName.trim()
    if (!name || quickAdding) return
    setQuickAddStatus(null)
    setQuickAdding(true)
    try {
      // Same path as the Players page: duplicate-name checks and friendly errors in both modes.
      const result = await createPlayer(name)
      if (!result.ok) {
        setQuickAddStatus({ kind: 'error', text: result.error.message })
        return
      }
      onAddNewPlayerToRoster(result.data)
      const at = board.seat(result.data, board.selectedSlotId)
      announceSeat(result.data.name, at)
      setNewPlayerName('')
      setQuickAddStatus({ kind: 'success', text: `Added ${name}${at ? ` on ${placeText(at)}` : ''}.` })
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setQuickAddStatus(null), QUICK_ADD_MESSAGE_MS)
    } finally {
      setQuickAdding(false)
    }
  }

  /** A week load is starting: clears the quick-add note and retires older Remove undos. */
  const resetQuickAdd = useCallback(() => {
    loadEpochRef.current += 1
    setQuickAddStatus(null)
  }, [])

  const handleRemoveFromSlot = (slotId: string) => {
    const r = board.removeFromSlot(slotId)
    if (!r) return
    setAnnouncement(`${r.playerName} removed from Court ${r.courtNumber}`)
    const epoch = loadEpochRef.current
    toast?.('success', `${r.playerName} removed from Court ${r.courtNumber}.`, {
      durationMs: REMOVE_UNDO_MS,
      action: {
        label: 'Undo',
        expiresAt: null, // a local edit: no deadline, hover or focus keeps the toast
        // Another week (or a reload) is on screen now: seating the player there would be wrong
        onClick: () => {
          if (epoch !== loadEpochRef.current) return false
          board.undoRemove(r)
        },
      },
    })
  }

  const handleSwapTeams = (courtNumber: number) => {
    board.swapTeams(courtNumber)
    setAnnouncement(`Court ${courtNumber}: 1st and 2nd place teams swapped`)
  }

  const handleSelectAll = async () => {
    const n = roster.length
    if (n === 0) return
    const replaces = board.attendedPlayerIds.size > 0
    if (replaces || n > SELECT_ALL_CONFIRM_OVER) {
      const ok = await confirm({
        title: `Seat all ${n} players?`,
        body: `This seats the whole roster, in roster order, on ${Math.ceil(n / 4)} courts${replaces ? ' and replaces the current seating' : ''}. Nothing is saved until you press Save.`,
        confirmLabel: `Seat ${n} players`,
      })
      if (!ok) return
    }
    board.seatAll()
  }

  const handleResetCourtAssignments = async () => {
    const ok = await confirm({
      title: `Clear Week ${selectedWeek}'s seating?`,
      body: 'Everyone goes back to the roster and the courts keep their points. Saved results stay as they are until you press Save.',
      confirmLabel: 'Clear seating',
      tone: 'danger',
    })
    if (ok) board.resetSeating()
  }

  return {
    announcement,
    handleBenchPlayerTap,
    handleRemoveFromSlot,
    handleSwapTeams,
    handleSelectAll,
    handleResetCourtAssignments,
    newPlayerName,
    setNewPlayerName,
    quickAdding,
    quickAddStatus,
    resetQuickAdd,
    handleQuickAddPlayer,
  }
}
