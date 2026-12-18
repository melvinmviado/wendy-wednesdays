import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { ToastApi } from './useToasts'
import type { useRsvp } from './useRsvp'
import type { RsvpError, RsvpIdentity, SetRsvpResult } from '@/types/rsvp'
import type { DockView } from '@/utils/rsvpDockView'
import { formatSessionDate } from '@/utils/rsvpSchedule'

/** How long a cancel waits before reaching the server (DECISIONS #4: unchanged). */
export const UNDO_MS = 5000

/** The inline confirmation. `fromDock`: the sheet was opened just for it, so it closes with it. */
export interface Confirming {
  identity: RsvpIdentity
  busy: boolean
  error: RsvpError | null
  fromDock: boolean
}

interface Options {
  r: ReturnType<typeof useRsvp>
  view: DockView
  toast: Pick<ToastApi, 'push' | 'dismiss'>
  /** The dock's section: after a change, focus moves to its primary control (RS-05). */
  sectionRef: RefObject<HTMLElement | null>
  userId: string | null
}

/** The toast after a successful RSVP, from the server's answer (it may have waitlisted you). */
export function confirmedMessage(data: SetRsvpResult, sessionDate: string | null, askedForWaitlist: boolean): string {
  const date = sessionDate ? formatSessionDate(sessionDate) : 'this week'
  if (data.waitlistPosition === null) return `You're in for ${date}.`
  const where = `You're #${data.waitlistPosition} on the waitlist. You move up automatically if someone cancels.`
  return askedForWaitlist ? where : `The run just filled. ${where}`
}

/**
 * The dock's flow: the sheet, the "Add X to the run?" step, Cancel with its 5 s Undo, and retry.
 * UI state only: when and what reaches the server is useRsvp's (cancelWithUndo keeps the timing).
 */
export function useRsvpDockFlow({ r, view, toast, sectionRef, userId }: Options) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [confirming, setConfirming] = useState<Confirming | null>(null)
  const [undoWindow, setUndoWindow] = useState<number | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [retried, setRetried] = useState(false)
  const sending = useRef(false)
  const confirmingRef = useRef(confirming)
  confirmingRef.current = confirming
  const pendingUndo = useRef<(() => boolean) | null>(null)
  const undoToast = useRef<number | null>(null)
  const windowSeq = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [focusAfter, setFocusAfter] = useState(0)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Signing in (or out) mid-question changes who the RSVP would be for, and a claimed player
  // overrides the name on screen. Drop the question without writing; they can tap again.
  useEffect(() => {
    const open = confirmingRef.current
    if (!open || sending.current) return
    if (open.fromDock) setSheetOpen(false)
    setConfirming(null)
  }, [userId])

  // Move focus to the dock's new primary control once the change has rendered.
  useEffect(() => {
    if (!focusAfter) return
    const t = setTimeout(() => sectionRef.current?.querySelector<HTMLElement>('[data-dock-primary]')?.focus(), 0)
    return () => clearTimeout(t)
  }, [focusAfter, sectionRef])
  const refocus = () => setFocusAfter((n) => n + 1)

  const closeWindow = (id: number) => setUndoWindow((cur) => (cur === id ? null : cur))
  const canRsvp = view.kind === 'open' || view.kind === 'full'
  const fail = (message: string) => toast.push('error', message)

  const join = () => {
    // Inside the undo window the button reads "Undo": it puts the spot back and drops the toast.
    if (pendingUndo.current?.()) {
      pendingUndo.current = null
      if (undoToast.current !== null) toast.dismiss(undoToast.current)
      undoToast.current = null
      setUndoWindow(null)
      refocus()
      return
    }
    // The button still read "Undo" but the cancel was already sent (page hidden): say so, and don't
    // fall through to "I'm in" while that request may still be in flight.
    if (undoWindow !== null && canRsvp) {
      pendingUndo.current = null
      if (undoToast.current !== null) toast.dismiss(undoToast.current)
      undoToast.current = null
      setUndoWindow(null)
      toast.push('success', 'Too late to undo: that was already sent.')
      return
    }
    if (!canRsvp) return // closed, live or loading: nothing to ask about
    if (!r.identity) return setSheetOpen(true) // first time on this device: ask who they are
    setConfirming({ identity: r.identity, busy: false, error: null, fromDock: true }) // everyone confirms first
    setSheetOpen(true)
  }

  const cancel = () => {
    const id = ++windowSeq.current
    const res = r.cancelWithUndo({
      delayMs: UNDO_MS,
      onSettled: (s) => {
        closeWindow(id) // sent (at the end of the window, or early when the page was hidden)
        if (!s.ok) fail(s.error.message) // the screen has already rolled back
      },
    })
    if (!res.ok) return fail(res.error.message)
    const { undo } = res.data
    pendingUndo.current = undo
    setUndoWindow(id)
    timers.current.push(setTimeout(() => closeWindow(id), UNDO_MS))
    const what = view.kind === 'waitlisted' ? 'You left the waitlist.' : `You're out for ${r.sessionDate ? formatSessionDate(r.sessionDate) : 'this week'}.`
    // `undo` itself, so a press after an early send returns false and the toast says it was too late.
    undoToast.current = toast.push('success', what, { durationMs: UNDO_MS, action: { label: 'Undo', onClick: undo } })
    refocus()
  }

  const pick = (identity: RsvpIdentity) => canRsvp && setConfirming({ identity, busy: false, error: null, fromDock: false })

  const cancelConfirm = () => {
    if (!confirming || sending.current) return // no backing out mid-write
    if (confirming.fromDock) setSheetOpen(false)
    setConfirming(null)
  }

  /** The one write. `sending` is a ref so a double tap in the same frame cannot send twice. */
  const confirmRsvp = async (who?: RsvpIdentity) => {
    if (!confirming || sending.current) return
    const identity = who ?? confirming.identity
    const waitlist = view.kind === 'full'
    sending.current = true
    setConfirming({ ...confirming, identity, busy: true, error: null })
    const res = await (waitlist ? r.joinWaitlist(identity) : r.setIn(identity))
    sending.current = false
    if (res.ok) {
      setConfirming(null)
      setSheetOpen(false)
      toast.push('success', confirmedMessage(res.data, r.sessionDate, waitlist))
    } else {
      setConfirming({ ...confirming, identity, busy: false, error: res.error })
    }
  }

  const { refresh } = r
  const retry = useCallback(async () => {
    setRetrying(true)
    await refresh()
    setRetrying(false)
    setRetried(true)
  }, [refresh])

  /** "Not X? Change name": drop the question (the sheet stays open) and forget the remembered name. */
  const changeName = () => {
    if (sending.current) return
    setConfirming(null)
    r.forgetIdentity()
  }

  const closeSheet = () => (confirming ? cancelConfirm() : setSheetOpen(false))

  return {
    sheetOpen,
    openSheet: () => setSheetOpen(true),
    closeSheet,
    confirming,
    undoing: undoWindow !== null && canRsvp,
    join,
    cancel,
    pick,
    cancelConfirm,
    changeName,
    confirmRsvp,
    retry,
    retrying,
    retryFailed: retried && !retrying && view.kind === 'error',
    /** From the sheet's own row: close it so the Undo toast and the dock are in view, then cancel. */
    cancelFromSheet: () => {
      setSheetOpen(false)
      cancel()
    },
  }
}
