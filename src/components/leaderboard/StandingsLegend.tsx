import { BadgeCheck } from 'lucide-react'
import { AppLink } from './AppLink'

const MEDALS = [
  ['bg-gold', '1st'],
  ['bg-silver', '2nd'],
  ['bg-bronze', '3rd'],
] as const

/** The key to the table's marks, right under it. Medal dots use the same tokens as the rank badges. */
export function StandingsLegend() {
  return (
    <div className="flex flex-col gap-1.5 text-xs text-muted">
      <ul aria-label="Table key" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {MEDALS.map(([dot, label]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span data-medal={label} className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden="true" />
            {label}
          </li>
        ))}
        <li>T2 = tied</li>
        <li>
          <span aria-hidden="true">▲▼</span>
          <span className="sr-only">Arrows</span> = since last week
        </li>
        <li className="flex items-center gap-1">
          <BadgeCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span className="sr-only">Check mark</span> = claimed by the player
        </li>
      </ul>
      <p>
        Ranked by total points; ties are ordered by weeks played. Tap a player for their weeks.{' '}
        <AppLink to="/rules" className="font-semibold text-ink-soft underline underline-offset-2 hover:text-ink">
          How scoring works
        </AppLink>
      </p>
    </div>
  )
}
