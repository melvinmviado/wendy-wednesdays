import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PairNight, PairNightInput, PairResult } from '@/types/pairs'
import { SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'
import {
  checkNightForm,
  isNightDirty,
  newNightValues,
  shiftNightDates,
  toNightFormValues,
  type NightField,
  type NightFormValues,
} from '@/utils/pairNightsForm'

interface Options {
  /** The night being edited, or null to add one. */
  night: PairNight | null
  /** Dates that already have a night. */
  takenDates: string[]
  now: Date
  save: (input: PairNightInput, isNew: boolean) => Promise<PairResult<void>>
  toast: (kind: 'success' | 'error', message: string) => void
  onSaved?: () => void
}

/** State for one night's form in the admin panel. Rules live in utils/pairNightsForm.ts. */
export function usePairNightForm({ night, takenDates, now, save, toast, onSaved }: Options) {
  const timeZone = night?.timezone ?? SESSION_TIME_ZONE
  const isNew = night === null
  const saved = useMemo(() => (night ? toNightFormValues(night) : null), [night])
  const [values, setValues] = useState<NightFormValues>(() => saved ?? newNightValues(now, timeZone, takenDates))
  const [touched, setTouched] = useState<Partial<Record<NightField, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  // Adopt what the database holds when it changes (a refetch, another admin), unless mid-edit.
  const lastSaved = useRef(saved)
  useEffect(() => {
    if (saved && (!lastSaved.current || !isNightDirty(values, lastSaved.current))) setValues(saved)
    lastSaved.current = saved
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change in the saved values should re-sync
  }, [saved])

  const check = useMemo(
    () => checkNightForm(values, { sessionDate: night?.sessionDate ?? null, timeZone, now, teamCount: night?.teamCount ?? 0, takenDates }),
    [values, night, timeZone, now, takenDates],
  )
  const dirty = isNew || (saved !== null && isNightDirty(values, saved))
  // For a new night `dirty` is always true (it can be saved as it starts); this says whether it was edited.
  const initial = useRef(values)
  const touchedAny = isNightDirty(values, initial.current)

  const set = useCallback(<K extends keyof NightFormValues>(name: K, value: NightFormValues[K]) => {
    // A new night's other times follow its start to another Wednesday (an existing night keeps its date).
    if (isNew && name === 'start') setValues((v) => shiftNightDates(v, value as string))
    else setValues((v) => ({ ...v, [name]: value }))
  }, [isNew])
  const blur = useCallback((name: NightField) => setTouched((t) => ({ ...t, [name]: true })), [])
  const reset = useCallback(() => {
    if (saved) setValues(saved)
    setTouched({})
    setSubmitted(false)
  }, [saved])

  const submit = useCallback(async () => {
    setSubmitted(true)
    if (!check.input || saving) return
    setSaving(true)
    const result = await save(check.input, isNew)
    setSaving(false)
    if (!result.ok) return toast('error', result.error.message)
    setSubmitted(false)
    setTouched({})
    toast('success', isNew ? 'Night added.' : 'Night saved.')
    onSaved?.()
  }, [check.input, saving, save, isNew, toast, onSaved])

  const visible = (name: NightField) => submitted || touched[name]
  return {
    timeZone, isNew, values, dirty, saving,
    touchedAny,
    errorCount: Object.keys(check.errors).length,
    submitted,
    errorFor: (name: NightField) => (visible(name) ? check.errors[name] : undefined),
    warningFor: (name: NightField) => (check.warnings[name] && !check.errors[name] ? check.warnings[name] : undefined),
    set, blur, reset, submit,
  }
}
