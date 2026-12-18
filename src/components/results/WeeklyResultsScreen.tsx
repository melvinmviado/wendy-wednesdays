import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CalendarX2, Pencil } from 'lucide-react'
import { useWeeklyResults } from '@/hooks/useWeeklyResults'
import { localDateInZone } from '@/lib/datetime'
import { isSupabaseConfigured } from '@/lib/supabase'
import type { ResultTeam, WeeklyResult } from '@/types/leaderboard'
import { adminResultsWeekHref } from '@/pages/admin/adminRoutes'
import { Alert } from '@/components/ui/Alert'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingState } from '@/components/ui/LoadingState'
import { useTabs } from '@/components/ui/Tabs'
import { formatSessionDate, SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'
import { CourtResultCard } from './CourtResultCard'
import { PodiumPairs } from './PodiumPairs'
import { WeekPhoto } from './WeekPhoto'
import { WeekPillBar } from './WeekPillBar'

interface WeeklyResultsScreenProps {
  isAdmin: boolean
  /** Week to show, e.g. from `?week=` or a jump from a player's weekly log. A new value switches the week. */
  initialWeek?: number | null
  /** A week pill was picked, so the URL can follow. */
  onWeekChange?: (week: number) => void
}

// A week is shown once it has scores, or has a date that is today or earlier (by the club's calendar).
// Weeks that are dated in the future, or have neither scores nor a date, stay hidden.
const isWeekVisible = (w: WeeklyResult, today: string) =>
  w.playedOn !== null && w.playedOn > today ? false : w.attendeeCount > 0 || w.playedOn !== null

const groupByCourt = (teams: ResultTeam[]) => {
  const map = new Map<number, ResultTeam[]>()
  teams.forEach((t) => map.set(t.courtNumber, [...(map.get(t.courtNumber) ?? []), t]))
  return [...map.entries()]
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function WeeklyResultsScreen({ isAdmin, initialWeek = null, onWeekChange }: WeeklyResultsScreenProps) {
  const { results, loading, error, refresh } = useWeeklyResults()
  const [selected, setSelected] = useState<number | null>(initialWeek)
  // A new requested week (a jump, Back) wins without a remount; no week asked for keeps the current one.
  const [requested, setRequested] = useState(initialWeek)
  if (initialWeek !== requested) {
    setRequested(initialWeek)
    if (initialWeek !== null) setSelected(initialWeek)
  }

  const visible = useMemo(() => {
    const today = localDateInZone(new Date(), SESSION_TIME_ZONE)
    return results.filter((w) => isWeekVisible(w, today))
  }, [results])

  // Fall back to the latest visible week when nothing (or a now-hidden week) is selected
  const week = visible.find((w) => w.weekNumber === selected) ?? visible[visible.length - 1]
  const courts = useMemo(() => (week ? groupByCourt(week.teams) : []), [week])
  // A linked week that isn't shown (not played yet): the URL and title follow the week on screen
  const shownWeek = week?.weekNumber
  useEffect(() => {
    if (initialWeek !== null && shownWeek !== undefined && shownWeek !== initialWeek) onWeekChange?.(shownWeek)
  }, [initialWeek, shownWeek, onWeekChange])
  const tabs = useTabs({
    values: visible.map((w) => String(w.weekNumber)),
    value: String(week?.weekNumber ?? ''),
    onChange: (v) => {
      setSelected(Number(v))
      onWeekChange?.(Number(v))
    },
    idBase: 'results-week',
  })
  const showPhoto = !!week?.podiumPhotoUrl || isAdmin

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-black tracking-tight text-ink">Weekly Results</h1>
        <p className="mt-2 text-ink-soft">Court finishes and points for each week.</p>
      </header>

      {error && (
        <Alert
          tone="error"
          title={results.length > 0 ? "Couldn't refresh the results. Showing the last copy we had." : "Couldn't load the weekly results."}
          onRetry={() => void refresh()}
        >
          {isAdmin ? `Details: ${error}` : null}
        </Alert>
      )}

      {!isSupabaseConfigured ? (
        <EmptyState title="Weekly results need a connected database." />
      ) : error && results.length === 0 ? null : loading && results.length === 0 ? (
        <LoadingState label="Loading results…" boxed />
      ) : !week ? (
        <EmptyState icon={CalendarX2} title="No weeks have been played yet.">
          Results will appear here after the first week.
        </EmptyState>
      ) : (
        <>
          <WeekPillBar weeks={visible.map((w) => w.weekNumber)} selected={week.weekNumber} tabs={tabs} />

          <div {...tabs.panelProps} className="flex flex-col gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-black text-ink">Week {week.weekNumber}</h2>
                {isAdmin && (
                  <Link to={adminResultsWeekHref(week.weekNumber)} className={buttonClass()}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Edit week {week.weekNumber}
                  </Link>
                )}
              </div>
              <p className="text-sm text-muted">
                {[week.playedOn ? formatSessionDate(week.playedOn) : null, count(week.attendeeCount, 'player', 'players'), count(courts.length, 'court', 'courts')]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="mt-1 text-xs text-muted">Courts here count from the top: Court 1 is the top court, not the gym's court number.</p>
            </div>

            {week.notes && <p className="text-ink-soft wrap-break-word">{week.notes}</p>}

            {/* Phones: podium, courts, then the photo. Wider: podium and photo side by side, courts below. */}
            <div className={`flex flex-col gap-4 ${showPhoto ? 'sm:grid sm:grid-cols-2 sm:items-start' : ''}`}>
              <PodiumPairs teams={week.teams} />
              {showPhoto && (
                <div className="order-last sm:order-none sm:col-start-2 sm:row-start-1">
                  <WeekPhoto weekNumber={week.weekNumber} photoUrl={week.podiumPhotoUrl} isAdmin={isAdmin} onChanged={refresh} />
                </div>
              )}
              <div className="flex flex-col gap-4 sm:col-span-2">
                {courts.length === 0 ? (
                  <EmptyState title="No court results were recorded for this week." />
                ) : (
                  courts.map(([courtNumber, teams]) => <CourtResultCard key={courtNumber} courtNumber={courtNumber} teams={teams} />)
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
