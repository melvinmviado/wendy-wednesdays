import React, { useMemo, useRef } from 'react'
import { Plus, Users } from 'lucide-react'
import type { PlayerScore } from '@/types/leaderboard'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import { getBenchPlayers } from '@/utils/weeklyEntry'
import { seatLabel } from '@/utils/weekEntryHelpers'
import { QuickAddForm } from './QuickAddForm'
import { RosterSearch } from './RosterSearch'
import { NextSeatIndicator } from './NextSeatIndicator'

// The roster is the bench, in name order: tap a name to seat them. Seated players stay listed, dimmed, below.
export const RosterPanel: React.FC<{ w: WeeklyEntry; rosterSize: number }> = ({ w, rosterSize }) => {
  const { courts, loadingWeek, searchFilter, setSearchFilter, filteredRoster, handleBenchPlayerTap, handleSlotTap } = w
  const searchRef = useRef<HTMLInputElement>(null)

  const unseated = useMemo(() => getBenchPlayers(filteredRoster, courts), [filteredRoster, courts])
  const seated = useMemo(() => {
    const where = new Map<string, { court: number; place: 1 | 2; slotId: string }>()
    courts.forEach((c) =>
      c.slots.forEach((s) => {
        if (s.playerId) where.set(s.playerId, { court: c.courtNumber, place: s.teamPlace, slotId: s.slotId })
      })
    )
    return filteredRoster.flatMap((player) => {
      const at = where.get(player.id)
      return at ? [{ player, ...at }] : []
    })
  }, [filteredRoster, courts])

  // After seating from a search, clear it and keep the field focused for the next name
  const seat = (player: PlayerScore) => {
    handleBenchPlayerTap(player)
    if (searchFilter) {
      setSearchFilter('')
      searchRef.current?.focus()
    }
  }

  return (
    <section aria-label="Roster" className="flex flex-col gap-4">
      <QuickAddForm {...w} />

      <NextSeatIndicator nextTarget={w.nextTarget} announcement={w.announcement} />

      <RosterSearch
        value={searchFilter}
        onChange={setSearchFilter}
        onEnter={() => {
          if (unseated.length === 1 && !loadingWeek) seat(unseated[0])
        }}
        onSelectAll={() => void w.handleSelectAll()}
        selectAllDisabled={rosterSize === 0 || loadingWeek}
        inputRef={searchRef}
      />

      {rosterSize === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line bg-surface px-4 py-10 text-center text-base text-muted">
          <Users className="h-6 w-6" aria-hidden="true" />
          <span>No active players yet. Use Quick add above.</span>
        </div>
      ) : filteredRoster.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface py-10 text-center text-base text-muted">No players match your search.</div>
      ) : (
        <ul className="flex flex-col gap-2 @3xl:max-h-[calc(100vh-16rem)] @3xl:overflow-y-auto">
          {unseated.map((player) => (
            <li key={player.id}>
              <button
                type="button"
                disabled={loadingWeek}
                onClick={() => seat(player)}
                aria-label={`Seat ${player.name}`}
                className="flex min-h-14 w-full select-none items-center justify-between gap-3 rounded-lg border border-line bg-ground px-3 py-2 text-left transition-colors hover:border-brand hover:bg-surface cursor-pointer disabled:opacity-50"
              >
                <span className="truncate text-base font-bold text-ink">{player.name}</span>
                <Plus className="h-5 w-5 shrink-0 text-ink-soft" aria-hidden="true" />
              </button>
            </li>
          ))}
          {seated.map(({ player, court, place, slotId }) => (
            <li key={player.id}>
              <button
                type="button"
                onClick={() => handleSlotTap(slotId)}
                aria-label={`${player.name}, Court ${court}, ${place === 1 ? '1st' : '2nd'} place. Select to swap, move or remove`}
                className="flex min-h-14 w-full select-none items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-left opacity-60 transition-colors hover:opacity-100 cursor-pointer"
              >
                <span className="truncate text-base font-semibold text-ink-soft">{player.name}</span>
                <span className="shrink-0 rounded-md bg-brand-soft px-2 py-1 text-sm font-semibold text-ink">{seatLabel(court, place)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
