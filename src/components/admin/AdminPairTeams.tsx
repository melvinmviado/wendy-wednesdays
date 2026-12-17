import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { PairNightToggle } from '@/components/pairs/PairNightToggle'
import { AdminRemoveButton } from '@/components/rsvp/AdminRemoveButton'
import { useAdminPairTeams } from '@/hooks/useAdminPairTeams'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairApi, PairNight } from '@/types/pairs'
import { adminPairMessage } from '@/utils/pairErrors'
import { registrationWindow, teamName, weekdayDate } from '@/utils/pairNights'
import { AdminAddPairTeamForm } from './AdminAddPairTeamForm'

interface AdminPairTeamsProps {
  /** Fixed Pairing Nights that haven't ended, earliest first. */
  nights: PairNight[]
  now: Date
  players: PlayerScore[]
  toast: (kind: 'success' | 'error', message: string) => void
  api?: PairApi
}

const WINDOW_LABEL = { not_open: 'registration not open yet', open: 'registration open', closed: 'registration closed' } as const

/** Admin > Event during a Fixed Pairing Night: its teams, with Add team and Remove, open or closed. */
export function AdminPairTeams({ nights, now, players, toast, api }: AdminPairTeamsProps) {
  const [picked, setPicked] = useState<string | null>(null)
  const night = nights.find((n) => n.sessionDate === picked) ?? nights[0] ?? null
  const t = useAdminPairTeams(night?.sessionDate ?? null, api)
  if (!night) return null

  const teams = t.roster?.teams ?? []
  const capacity = t.roster?.capacity ?? night.capacity
  const count = t.roster?.teamCount ?? night.teamCount

  const add = async (p1: string, p2: string) => {
    const res = await t.add(p1, p2)
    if (res.ok) toast('success', `Added ${teamName(res.data.players)}.`)
    else toast('error', adminPairMessage(res.error))
    return res.ok
  }
  const remove = async (teamId: string, name: string) => {
    const res = await t.remove(teamId)
    if (res.ok) toast('success', `Removed ${name}.`)
    else toast('error', adminPairMessage(res.error))
  }

  return (
    <section aria-labelledby="pair-teams-heading" className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-col gap-3 border-b border-line p-4">
        <div>
          <h2 id="pair-teams-heading" className="text-lg font-bold text-ink">Fixed Pairing teams</h2>
          <p className="text-sm text-ink-soft">
            {weekdayDate(night.sessionDate)} • {count}/{capacity} teams • {WINDOW_LABEL[registrationWindow(night, now)]}
          </p>
        </div>
        {nights.length > 1 && <PairNightToggle nights={nights} selected={night.sessionDate} onSelect={setPicked} />}
      </header>
      {t.roster && (
        <AdminAddPairTeamForm key={night.sessionDate} players={players} teams={teams} full={count >= capacity} busy={t.busy} onAdd={add} />
      )}
      <div className="p-4">
        {!t.roster && t.loading ? (
          <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-muted">
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> Loading teams…
          </p>
        ) : !t.roster ? (
          <div role="alert" className="flex flex-col items-center gap-2 py-6 text-sm text-muted">
            <p>Couldn't load the teams. {t.error?.message}</p>
            <button type="button" onClick={() => void t.refresh()} className="min-h-11 cursor-pointer rounded-lg border border-line px-4 font-semibold text-ink hover:bg-raised">
              Try again
            </button>
          </div>
        ) : teams.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No teams yet.</p>
        ) : (
          <ol aria-label="Teams" className="flex flex-col divide-y divide-line">
            {teams.map((team, i) => {
              const name = teamName(team.players)
              return (
                <li key={team.teamId} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="w-6 shrink-0 text-right text-sm font-bold tabular-nums text-muted">{i + 1}</span>
                  <span className="flex shrink-0 -space-x-2">
                    {team.players.map((pl) => (
                      <Avatar key={pl.playerId} name={pl.name} avatarUrl={pl.avatarUrl} size={32} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1 font-semibold text-ink wrap-break-word">{name}</span>
                  <AdminRemoveButton rowId={team.teamId} name={name} disabled={t.busy} onConfirm={() => void remove(team.teamId, name)} />
                </li>
              )
            })}
          </ol>
        )}
        {t.roster && t.error && <p className="mt-2 text-sm text-muted">Couldn't refresh the teams ({t.error.message}). They may be out of date.</p>}
      </div>
    </section>
  )
}
