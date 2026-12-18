import type { ReactNode } from 'react'
import { Avatar } from '@/components/Avatar'
import type { RsvpRosterEntry } from '@/types/rsvp'

interface AdminRsvpMatchesProps {
  query: string
  /** Everyone in, in queue order. */
  people: RsvpRosterEntry[]
  capacity: number
  action: (e: RsvpRosterEntry) => ReactNode
}

/** Search results over the RSVP list. Each row keeps its real place ("In #3", "Waitlist #2"), not its place among the matches. */
export function AdminRsvpMatches({ query, people, capacity, action }: AdminRsvpMatchesProps) {
  const q = query.trim().toLowerCase()
  const matches = people.filter((e) => e.name.toLowerCase().includes(q))
  if (matches.length === 0) return <p className="py-3 text-center text-sm text-muted">Nobody on the list matches "{query.trim()}".</p>
  return (
    <ul aria-label="Matching names" className="flex flex-col gap-1">
      {matches.map((e) => {
        const pos = e.position ?? 0
        const place = pos > capacity ? `Waitlist #${pos - capacity}` : `In #${pos}`
        return (
          <li key={e.rsvpId} className="flex min-h-11 flex-wrap items-center gap-3 rounded-lg px-2">
            <Avatar name={e.name} avatarUrl={e.avatarUrl} size={32} />
            <span className="min-w-0 flex-1 truncate text-base font-semibold text-ink">{e.name}</span>
            {e.isGuest && <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-ink-soft">Guest</span>}
            <span className="shrink-0 text-xs font-semibold text-ink-soft">{place}</span>
            {action(e)}
          </li>
        )
      })}
    </ul>
  )
}
