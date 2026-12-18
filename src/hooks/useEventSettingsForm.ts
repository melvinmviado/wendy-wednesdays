import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { EventSettings, EventSettingsInput, EventSettingsResult } from '../lib/eventSettings'
import { SESSION_TIME_ZONE } from '../utils/rsvpSchedule'
import {
  checkForm,
  cutoffBefore,
  describeReplacedRun,
  isDirty,
  nextWednesdayRun,
  toFormValues,
  wouldCloseRsvpNow,
  type FieldName,
  type FormValues,
} from '../utils/eventSettingsForm'

interface Options {
  settings: EventSettings | null
  update: (input: EventSettingsInput) => Promise<EventSettingsResult<EventSettings>>
  toast: (kind: 'success' | 'error', message: string) => void
  /** Asks before a save that would put a run that hasn't ended back on the default schedule. Resolves true to go on. */
  confirmReplace?: (message: string) => Promise<boolean>
}

/** State and rules for the admin event-settings form. The components only draw it. */
export function useEventSettingsForm({ settings, update, toast, confirmReplace }: Options) {
  const timeZone = settings?.timezone ?? SESSION_TIME_ZONE
  // With no row, the form starts from the default schedule; `saved` is that same starting point,
  // so nothing counts as a change (or gets saved) until the admin edits and presses Save.
  const saved = useMemo(() => toFormValues(settings, timeZone, new Date()), [settings, timeZone])
  const [values, setValues] = useState<FormValues>(saved)
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [now, setNow] = useState(() => new Date())

  // Keep "in the past" warnings honest while the page sits open.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  // Adopt what the database holds when it first loads or changes, unless the admin is mid-edit.
  const lastSaved = useRef(saved)
  useEffect(() => {
    if (!isDirty(values, lastSaved.current)) setValues(saved)
    lastSaved.current = saved
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change in the saved values should re-sync
  }, [saved])

  const check = useMemo(() => checkForm(values, timeZone, now), [values, timeZone, now])
  const dirty = isDirty(values, saved)

  const setField = useCallback((name: FieldName, value: string) => {
    setValues((v) => ({ ...v, [name]: value }))
    setConfirming(false) // what was being confirmed no longer matches the form
  }, [])
  const blur = useCallback((name: FieldName) => setTouched((t) => ({ ...t, [name]: true })), [])
  const reset = useCallback(() => {
    setValues(saved)
    setTouched({})
    setSubmitted(false)
    setConfirming(false)
  }, [saved])

  const fillRun = useCallback(() => {
    const run = nextWednesdayRun(new Date(), timeZone)
    setValues((v) => ({ ...v, start: run.start, end: run.end }))
    setConfirming(false)
  }, [timeZone])
  const cutoffFill = cutoffBefore(values.start, 24, timeZone)
  const fillCutoff = useCallback(() => {
    if (cutoffFill) setField('cutoff', cutoffFill)
  }, [cutoffFill, setField])

  const save = useCallback(async () => {
    if (!check.input) return
    setConfirming(false)
    setSaving(true)
    const result = await update(check.input)
    setSaving(false)
    if (result.ok) {
      setSubmitted(false)
      setTouched({})
      toast('success', 'Event settings saved.')
    } else {
      toast('error', result.error.message)
    }
  }, [check.input, update, toast])

  /** Validates; asks first if this replaces a run that hasn't ended, or would close RSVPs right now; then saves. */
  const submit = useCallback(async () => {
    setSubmitted(true)
    if (!check.input || saving) return
    const replaced = describeReplacedRun(new Date(), settings, check.input)
    if (replaced && confirmReplace && !(await confirmReplace(replaced))) return
    if (wouldCloseRsvpNow(new Date(), settings, check.input)) setConfirming(true)
    else void save()
  }, [check.input, saving, settings, save, confirmReplace])

  const visible = (name: FieldName) => submitted || touched[name]
  const errorCount = Object.keys(check.errors).length

  return {
    timeZone, values, dirty, saving, confirming, submitted, errorCount,
    errorFor: (name: FieldName) => (visible(name) ? check.errors[name] : undefined),
    warningFor: (name: FieldName) => (check.warnings[name] && !check.errors[name] ? check.warnings[name] : undefined),
    setField, blur, reset, fillRun, fillCutoff, canFillCutoff: cutoffFill !== null,
    submit, confirmSave: save, cancelConfirm: () => setConfirming(false),
  }
}
