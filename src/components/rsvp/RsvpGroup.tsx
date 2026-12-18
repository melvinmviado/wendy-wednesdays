import React from 'react'
import type { RsvpRosterEntry } from '@/types/rsvp'
import { Avatar } from '@/components/Avatar'

interface PersonProps {
  entry: RsvpRosterEntry
  place: number
  mine: boolean
  action?: React.ReactNode
  /** Your own row: a Cancel right there, so you don't have to close the list to find the dock's. */
  onCancelMine?: () => void
}

/** One numbered row of the RSVP list. Admin actions wrap to their own line on a phone so the name keeps its room. */
const Person: React.FC<PersonProps> = ({ entry, place, mine, action, onCancelMine }) => (
  <li className={`flex min-h-11 flex-wrap items-center gap-x-3 rounded-lg px-2 ${mine ? 'bg-brand-soft' : ''}`}>
    <span className="w-6 shrink-0 text-right text-sm tabular-nums text-muted">{place}</span>
    <Avatar name={entry.name} avatarUrl={entry.avatarUrl} size={32} />
    <span className="min-w-0 flex-1 truncate text-base font-semibold text-ink">{entry.name}</span>
    {entry.isGuest && <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-ink-soft">Guest</span>}
    {mine && <span className="shrink-0 text-xs font-bold text-ink">You</span>}
    {mine && onCancelMine && (
      <button type="button" onClick={onCancelMine} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center px-2 text-sm font-medium text-muted underline underline-offset-2 hover:text-ink">
        Cancel
      </button>
    )}
    {action && <div className="flex basis-full justify-end sm:basis-auto">{action}</div>}
  </li>
)

/** A titled, numbered section of the RSVP list (Going, Waitlist). Renders nothing when empty. */
export const Group: React.FC<{
  title: string
  people: RsvpRosterEntry[]
  isMine: (e: RsvpRosterEntry) => boolean
  offset?: number
  action?: (e: RsvpRosterEntry) => React.ReactNode
  /** A line under the heading, e.g. how the waitlist moves. */
  note?: string
  onCancelMine?: () => void
}> = ({ title, people, isMine, offset = 0, action, note, onCancelMine }) =>
  people.length === 0 ? null : (
    <section aria-label={title} className="flex flex-col gap-1">
      <h3 className="px-2 text-xs font-bold uppercase tracking-wide text-muted">{title} ({people.length})</h3>
      {note && <p className="px-2 text-sm text-ink-soft">{note}</p>}
      <ol>
        {people.map((e, i) => (
          <Person key={e.rsvpId} entry={e} place={offset + i + 1} mine={isMine(e)} action={action?.(e)} onCancelMine={onCancelMine} />
        ))}
      </ol>
    </section>
  )
