import { useRef } from 'react'
import { describeForScreenReader, type DockView } from '@/utils/rsvpDockView'

/**
 * The text for the dock's polite live region. Silent for the first settled view (the visible bar
 * already says it; announcing it on every page load is noise), then whatever describeForScreenReader
 * says once the visitor's own status or the phase changes. The headcount is never part of it, so a
 * poll that only sees other people RSVP announces nothing.
 */
export function useDockAnnouncement(view: DockView): string {
  const text = describeForScreenReader(view)
  const baseline = useRef<string | null>(null)
  const changed = useRef(false)
  if (view.kind !== 'loading' && baseline.current === null) baseline.current = text
  if (baseline.current !== null && text !== baseline.current) changed.current = true
  return changed.current ? text : ''
}
