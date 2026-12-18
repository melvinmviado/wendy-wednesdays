import { createElement, useState, useEffect, useMemo, useCallback, useRef } from 'react'
import type { PlayerScore } from '../types/leaderboard'
import { buildCourtsFromRecords, buildSaveRecords, getCourtWarnings, type SavedPlacement } from '../utils/weeklyEntry'
import type { SaveResult } from '../components/SaveResultModal'
import type { ConfirmOptions } from '../components/ui/useConfirm'
import type { ToastApi } from './useToasts'
import { loadWeekPlacements, saveWeekScores } from '../data/weekEntry'
import { saveWeekMeta } from '../data/weeklyResults'
import { isSupabaseConfigured } from '../lib/supabase'
import { clearDraft, readDraft } from '../utils/weekDraft'
import {
  defaultPlayedOn,
  getSaveQuestion,
  nextSeatTarget,
  pickDefaultWeek,
  placementKey,
  placementsKey,
  shouldWritePlayedOn,
  sortByName,
  type SaveQuestion,
} from '../utils/weekEntryHelpers'
import { UNKNOWN_PLAYER, useCourtBoard } from './useCourtBoard'
import { useRecordedWeeks } from './useRecordedWeeks'
import { useWeekDraft } from './useWeekDraft'
import { useEntryActions, type Confirm } from './useEntryActions'

export type { Confirm }

interface UseWeeklyEntryArgs {
  roster: PlayerScore[]
  onLeaderboardUpdated: () => void
  onAddNewPlayerToRoster: (newPlayer: PlayerScore) => void
  /** Promise-based confirm (useConfirm) for every question this screen asks. */
  confirm: Confirm
  /** Undo toasts after a removal; without it removals simply happen. */
  toast?: ToastApi['push']
  /** Clock for the "Played on" default. */
  now?: () => Date
  /** A week asked for by link (`?week=N`): opens instead of the first unrecorded one. */
  initialWeek?: number | null
}

/** A save error in plain words, with a hint when it looks like a sign-in problem. */
function saveErrorMessage(err: unknown): string {
  if (typeof err !== 'object' || err === null || !('message' in err) || typeof err.message !== 'string') {
    return 'Failed to save court results'
  }
  const e = err as { message: string; details?: string; hint?: string }
  const msg = [e.message, e.details, e.hint].filter(Boolean).join(' – ')
  return /row-level security|jwt|permission denied/i.test(e.message) ? `${msg} (Please log in as admin and try again.)` : msg
}

const errText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback)

const toConfirm = (q: SaveQuestion): ConfirmOptions => ({
  title: q.title,
  confirmLabel: q.confirmLabel,
  tone: q.tone,
  body:
    q.lines.length > 1
      ? createElement('ul', { className: 'flex list-disc flex-col gap-1 pl-5' }, q.lines.map((l) => createElement('li', { key: l }, l)))
      : q.lines[0],
})

/**
 * The admin weekly-entry screen: pick a week (opens on the first unrecorded one), load its saved
 * seating onto the court board (useCourtBoard), quick-add players, and save. Guards: a failed load
 * blocks Save until a retry succeeds, weeks can't be switched mid-save, unsaved seating is kept as
 * a draft (useWeekDraft) and only discarded on confirm, replacing saved results asks first, and a
 * week saved elsewhere since it was loaded stops the save.
 */
export const useWeeklyEntry = ({ roster, onLeaderboardUpdated, onAddNewPlayerToRoster, confirm, toast, now = () => new Date(), initialWeek = null }: UseWeeklyEntryArgs) => {
  const board = useCourtBoard(roster)
  const { courts, replaceCourts, attendedPlayerIds } = board
  const recorded = useRecordedWeeks()

  const [selectedWeek, setSelectedWeek] = useState<number>(1)
  // false until the default week is known (or the admin picks one)
  const [weekReady, setWeekReady] = useState(false)
  const [loadedWeek, setLoadedWeek] = useState<number | null>(null)
  const [searchFilter, setSearchFilter] = useState('')
  const [playedOn, setPlayedOnState] = useState('')
  // The admin edited "Played on" for the loaded week: only then may a save replace a stored date
  const playedOnTouchedRef = useRef(false)

  const [saving, setSaving] = useState(false)
  const [loadingWeek, setLoadingWeek] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [saveResult, setSaveResult] = useState<SaveResult | null>(null)
  // The week was saved elsewhere since this screen loaded it, and the admin chose not to overwrite
  const [staleWeek, setStaleWeek] = useState<number | null>(null)
  // How many legacy attended-but-unseated players were auto-placed on load (0 = no notice)
  const [legacyPlacedCount, setLegacyPlacedCount] = useState(0)
  // The active week could not be loaded: nothing on screen reflects it, so saving is blocked
  // until a retry succeeds (otherwise the previous week's seating could overwrite this one).
  const [loadFailed, setLoadFailed] = useState(false)
  // placementKey of the courts as last loaded or saved, to warn before discarding edits
  const [savedKey, setSavedKey] = useState(() => placementKey([]))

  // Roster and recorded weeks are read through refs so their changes never reload the week and
  // wipe unsaved seating.
  const rosterRef = useRef(roster)
  const recordedRef = useRef(recorded.weeks)
  // The recorded weeks loaded without error, so a missing entry really means "nothing stored"
  const recordedKnown = recorded.loaded && !recorded.failed
  const recordedKnownRef = useRef(recordedKnown)
  useEffect(() => {
    rosterRef.current = roster
    recordedRef.current = recorded.weeks
    recordedKnownRef.current = recordedKnown
  }, [roster, recorded.weeks, recordedKnown])
  const nowRef = useRef(now)
  nowRef.current = now
  // Players with an attended row for the active week as last loaded/saved. Lets save mark
  // players who were removed from a court (even if no longer on the roster) as not attended.
  const savedAttendeeIdsRef = useRef<Set<string>>(new Set())
  // placementsKey of the rows as loaded or saved, to spot a save made elsewhere in between
  const loadedRowsKeyRef = useRef(placementsKey([]))
  const loadSeqRef = useRef(0)
  const busyRef = useRef(false)

  const isDirty = placementKey(courts) !== savedKey
  const draft = useWeekDraft({
    week: selectedWeek,
    ready: weekReady && loadedWeek === selectedWeek && !loadingWeek && !loadFailed,
    courts,
    isDirty,
  })
  const { check: checkDraft, hide: hideDraft } = draft
  const actions = useEntryActions({ board, roster, selectedWeek, confirm, toast, onAddNewPlayerToRoster })
  const { resetQuickAdd } = actions

  // Open on the week the link asked for, else the first week with no saved results once that is known
  const initialWeekRef = useRef(initialWeek)
  useEffect(() => {
    if (weekReady) return
    if (initialWeekRef.current !== null) setSelectedWeek(initialWeekRef.current)
    else if (recorded.loaded) setSelectedWeek(pickDefaultWeek(recorded.weeks))
    else return
    setWeekReady(true)
  }, [recorded.loaded, recorded.weeks, weekReady])

  const loadWeekData = useCallback(async (week: number) => {
    const seq = ++loadSeqRef.current
    setLoadingWeek(true)
    setErrorMsg(null)
    resetQuickAdd()
    setLegacyPlacedCount(0)
    setLoadFailed(false)
    setStaleWeek(null)
    hideDraft()

    try {
      const attendedRows = await loadWeekPlacements(week)
      if (seq !== loadSeqRef.current) return // a newer week load superseded this one

      const nameOf = (id: string) => rosterRef.current.find((p) => p.id === id)?.name ?? UNKNOWN_PLAYER
      const { courts: loaded, unseatedCount } = buildCourtsFromRecords(attendedRows, nameOf)
      savedAttendeeIdsRef.current = new Set(attendedRows.map((r) => r.playerId))
      loadedRowsKeyRef.current = placementsKey(attendedRows)
      replaceCourts(loaded)
      setSavedKey(placementKey(loaded))
      setLegacyPlacedCount(unseatedCount)
      setLoadedWeek(week)
      // A recorded week keeps its date; the effect below fills it in if the recorded weeks arrive later
      playedOnTouchedRef.current = false
      setPlayedOnState(defaultPlayedOn(recordedRef.current.get(week), recordedKnownRef.current, nowRef.current()))
      checkDraft(week, loaded)
    } catch (err: unknown) {
      if (seq !== loadSeqRef.current) return
      setErrorMsg(`Couldn't load Week ${week}: ${errText(err, 'Error loading week data')}`)
      // Drop the previous week's seating so it can't be saved under this week's number
      savedAttendeeIdsRef.current = new Set()
      loadedRowsKeyRef.current = placementsKey([])
      replaceCourts([])
      setSavedKey(placementKey([]))
      setLoadedWeek(null)
      setLoadFailed(true)
    } finally {
      if (seq === loadSeqRef.current) setLoadingWeek(false)
    }
  }, [replaceCourts, checkDraft, hideDraft, resetQuickAdd])

  // The recorded weeks can land after the week's rows (?week=N, an early pill tap) or fail: keep the
  // untouched field in step with what is known, so it never shows a guess for a recorded week.
  useEffect(() => {
    if (loadedWeek === null || loadedWeek !== selectedWeek || playedOnTouchedRef.current) return
    setPlayedOnState(defaultPlayedOn(recorded.weeks.get(loadedWeek), recordedKnown, nowRef.current()))
  }, [loadedWeek, selectedWeek, recorded.weeks, recordedKnown])

  const setPlayedOn = (value: string) => {
    playedOnTouchedRef.current = true
    setPlayedOnState(value)
  }

  // Reload only when the active week changes
  useEffect(() => {
    if (weekReady) void loadWeekData(selectedWeek)
  }, [weekReady, selectedWeek, loadWeekData])

  // Switch weeks. Not while a save is running (it would finish against the new week's state),
  // and unsaved seating is only thrown away after the admin confirms.
  const selectWeek = async (week: number) => {
    if ((week === selectedWeek && weekReady) || saving) return
    if (isDirty && loadedWeek === selectedWeek) {
      const ok = await confirm({
        title: `Discard Week ${selectedWeek}'s changes?`,
        body: `Week ${selectedWeek} has unsaved changes. They are lost if you open Week ${week}.`,
        confirmLabel: `Discard and open Week ${week}`,
        tone: 'danger',
      })
      if (!ok) return
      clearDraft(selectedWeek)
    }
    setSaveResult(null)
    setWeekReady(true)
    setSelectedWeek(week)
  }

  const restoreDraft = () => {
    const restored = draft.take()
    if (restored) replaceCourts(restored)
  }

  /** Drop this screen's changes and show the week as saved now (after a save made elsewhere). */
  const reloadWeek = () => {
    clearDraft(selectedWeek)
    void loadWeekData(selectedWeek)
  }

  const handleSaveWeek = async () => {
    if (loadFailed || loadingWeek || saving || busyRef.current) return // nothing trustworthy to save yet
    busyRef.current = true
    const week = selectedWeek
    const courtsToSave = courts
    try {
      const question = getSaveQuestion({
        week,
        savedCount: savedAttendeeIdsRef.current.size,
        changed: isDirty,
        seatedCount: attendedPlayerIds.size,
        courtWarnings: getCourtWarnings(courtsToSave),
      })
      if (question && !(await confirm(toConfirm(question)))) return

      setSaving(true)
      setErrorMsg(null)
      setSaveResult(null)
      // A week switch during the save starts a new load; the result below must not leak into it.
      const loadSeq = loadSeqRef.current

      // Last check: has someone saved this week since it was loaded here?
      let fresh: SavedPlacement[]
      try {
        fresh = await loadWeekPlacements(week)
      } catch (err: unknown) {
        setSaveResult({ status: 'error', message: `Couldn't check Week ${week} before saving: ${errText(err, 'network error')}. Nothing was saved.` })
        return
      }
      if (placementsKey(fresh) !== loadedRowsKeyRef.current) {
        setSaving(false)
        const go = await confirm({
          title: `Week ${week} changed since you opened it`,
          body: `Someone saved Week ${week} from another tab or device (${fresh.length} players now). Save anyway replaces their results with this screen's. Don't save to keep editing; you can then reload the week to see their version.`,
          confirmLabel: 'Save anyway',
          cancelLabel: "Don't save",
          tone: 'danger',
        })
        if (!go) {
          setStaleWeek(week)
          return
        }
        setSaving(true)
        setStaleWeek(null)
        // Their attendees who aren't seated here must be written as absent too
        for (const r of fresh) savedAttendeeIdsRef.current.add(r.playerId)
      }

      // attended = true exactly for seated players; everyone else (including players removed from
      // a court since the last save) is written as not attended so stats stay correct.
      const records = buildSaveRecords(courtsToSave, roster, week, savedAttendeeIdsRef.current)
      await saveWeekScores(records, week, roster)
      const attended = records.filter((r) => r.attended)

      if (loadSeq === loadSeqRef.current) {
        savedAttendeeIdsRef.current = new Set(attended.map((r) => r.player_id))
        loadedRowsKeyRef.current = placementsKey(
          attended.map((r) => ({ playerId: r.player_id, courtNumber: r.court_number, finishOrder: r.finish_order, points: r.points })),
        )
        setSavedKey(placementKey(courtsToSave))
        clearDraft(week)
        hideDraft() // an older draft's offer is superseded by this save
      }

      // The date goes through the existing weeks upsert, which only touches the columns it is given
      let dateNote = ''
      const rec = recordedRef.current.get(week)
      const touched = playedOnTouchedRef.current
      if (isSupabaseConfigured && attended.length > 0 && shouldWritePlayedOn({ playedOn, touched, known: recordedKnownRef.current, rec })) {
        try {
          await saveWeekMeta(week, { playedOn })
        } catch (err: unknown) {
          dateNote = ` The date couldn't be saved (${errText(err, 'unknown error')}).`
          // Keep the value on screen (and send it again next save) rather than resetting it to what is stored
          if (loadSeq === loadSeqRef.current) playedOnTouchedRef.current = true
        }
      }

      onLeaderboardUpdated()
      void recorded.refresh()
      setLegacyPlacedCount(0)
      setSaveResult({
        status: 'success',
        message: `Saved ${attended.length} players across ${courtsToSave.length} courts. Leaderboard recomputed.${dateNote}`,
      })
    } catch (err: unknown) {
      console.error('Failed to save court results:', err)
      setSaveResult({ status: 'error', message: saveErrorMessage(err) })
    } finally {
      busyRef.current = false
      setSaving(false)
    }
  }

  const filteredRoster = useMemo(() => {
    const q = searchFilter.trim().toLowerCase()
    const sorted = sortByName(roster)
    return q ? sorted.filter((p) => p.name.toLowerCase().includes(q)) : sorted
  }, [roster, searchFilter])

  // Count summaries ("12 players, 3 courts")
  const attendedCount = attendedPlayerIds.size
  const courtCount = attendedCount === 0 ? 0 : courts.length

  return {
    ...board,
    ...actions,
    handleBenchPlayerTap: (player: PlayerScore) => {
      actions.handleBenchPlayerTap(player)
      setErrorMsg(null)
    },
    nextTarget: nextSeatTarget(courts, board.selectedSlotId),
    selectedWeek,
    selectWeek,
    weekReady,
    recordedWeeks: recorded.weeks,
    recordedFailed: recorded.failed,
    playedOn,
    setPlayedOn,
    canSaveDate: isSupabaseConfigured,
    saveResult,
    setSaveResult,
    attendedCount,
    courtCount,
    searchFilter,
    setSearchFilter,
    saving,
    loadingWeek,
    loadFailed,
    retryLoad: () => loadWeekData(selectedWeek),
    isDirty,
    /** This device holds a copy of the seating on screen, so leaving now loses nothing. */
    hasStoredDraft: () => {
      const d = readDraft(selectedWeek)
      return d !== null && placementKey(d.courts) === placementKey(courts)
    },
    errorMsg,
    staleWeek,
    reloadWeek,
    draftOffer: draft.offer,
    restoreDraft,
    discardDraft: draft.discard,
    legacyPlacedCount,
    dismissLegacyNotice: () => setLegacyPlacedCount(0),
    handleSaveWeek,
    filteredRoster,
  }
}

export type WeeklyEntry = ReturnType<typeof useWeeklyEntry>
