import { useCallback, useMemo, useState } from 'react'
import type { PlayerScore } from '@/types/leaderboard'
import type { RankMovement } from '@/utils/ranking'
import { ClaimSection } from '@/components/claims/ClaimSection'
import { LeaderboardTable, filterRanked } from '@/components/LeaderboardTable'
import { PlayerStatsModal, type SelectedPlayer } from '@/components/PlayerStatsModal'
import { LeaderboardToolbar } from '@/components/leaderboard/LeaderboardToolbar'
import { SeasonHeader } from '@/components/leaderboard/SeasonHeader'
import { StandingsStatus } from '@/components/leaderboard/StandingsStatus'
import { StandingsLegend } from '@/components/leaderboard/StandingsLegend'
import { HolidayBreakBanner } from '@/components/leaderboard/HolidayBreakBanner'
import { rowId } from '@/components/leaderboard/LeaderboardRow'
import { useConfirm } from '@/components/ui/useConfirm'
import { useMyPlayer } from '@/hooks/useMyPlayer'
import { useJumpToRow } from '@/hooks/useJumpToRow'
import { useResumeClaim } from '@/hooks/useResumeClaim'
import { clearClaimIntent, rememberClaimIntent } from '@/utils/claimIntent'
import { breakStarted, type HolidayBreak } from '@/utils/pairNights'
import { localDateInZone } from '@/lib/datetime'
import { SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'

interface LeaderboardViewProps {
  players: PlayerScore[]
  movement: Map<string, RankMovement>
  loading: boolean
  loaded: boolean
  error: string | null
  isAdmin: boolean
  isConfigured: boolean
  /** Signed-in users who can claim see the claim box; everyone else (configured) gets a sign-in prompt. */
  canClaim: boolean
  /** Highest recorded week, for "After week 5 of 8". */
  latestWeek?: number | null
  onRefresh: () => void
  /** Demo mode only: resets the standings. The view asks first. */
  onResetDemo: () => void
  onRecordWeek: () => void
  onOpenWeek: (week: number) => void
  onSignIn: () => void
  /** Set while a holiday break (nights with no season points) is coming up or under way. */
  holidayBreak?: HolidayBreak | null
  /** Opens the Fixed Pairing tab from the banner. */
  onOpenPairs?: () => void
}

/** The leaderboard tab: season header, search and actions, the standings and the player stats dialog. */
export function LeaderboardView(p: LeaderboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [statsPlayer, setStatsPlayer] = useState<SelectedPlayer | null>(null)
  const { confirm, dialog } = useConfirm()
  const mine = useMyPlayer()
  const myPlayerId = mine && p.players.some((pl) => pl.id === mine.id) ? mine.id : null
  const clearSearch = useCallback(() => setSearchQuery(''), [])
  const jumpToMe = useJumpToRow(myPlayerId ? rowId(myPlayerId) : null, clearSearch)
  const shown = useMemo(() => filterRanked(p.players, searchQuery).length, [p.players, searchQuery])
  // Back from "Sign in to claim this player": that player's sheet reopens with the claim form.
  useResumeClaim(p.players, p.canClaim, setStatsPlayer)
  const closeStats = () => {
    clearClaimIntent() // seen (or dismissed): a later sign-in doesn't reopen it
    setStatsPlayer(null)
  }

  const resetDemo = async () => {
    const ok = await confirm({
      title: 'Reset the demo standings?',
      body: 'The leaderboard goes back to the sample players. This only affects this browser.',
      confirmLabel: 'Reset',
      tone: 'danger',
    })
    if (!ok) return
    p.onResetDemo()
    setSearchQuery('')
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-8">
      <SeasonHeader players={p.players} latestWeek={p.latestWeek ?? null} paused={breakStarted(p.holidayBreak, localDateInZone(new Date(), SESSION_TIME_ZONE))} />

      {p.holidayBreak && <HolidayBreakBanner holidayBreak={p.holidayBreak} onOpenPairs={p.onOpenPairs} />}

      <LeaderboardToolbar
        searchQuery={searchQuery}
        onSearch={setSearchQuery}
        shown={shown}
        total={p.players.length}
        isAdmin={p.isAdmin}
        isConfigured={p.isConfigured}
        refreshing={p.loading}
        onRecordWeek={p.onRecordWeek}
        onRefresh={p.onRefresh}
        onResetDemo={() => void resetDemo()}
        onJumpToMe={myPlayerId ? jumpToMe : undefined}
      />

      <StandingsStatus
        loading={p.loading}
        loaded={p.loaded}
        error={p.error}
        playerCount={p.players.length}
        isAdmin={p.isAdmin}
        onRetry={p.onRefresh}
      />

      {p.players.length > 0 && (
        <section aria-label="Season standings" className="flex flex-col gap-3">
          <LeaderboardTable
            players={p.players}
            searchQuery={searchQuery}
            onSelectPlayer={setStatsPlayer}
            movement={p.movement}
            myPlayerId={myPlayerId}
          />
          <StandingsLegend />
          <PlayerStatsModal
            selected={statsPlayer}
            onClose={closeStats}
            onSelectWeek={p.onOpenWeek}
            showErrorDetails={p.isAdmin}
            renderExtra={(player) => <ClaimSection playerId={player.id} playerName={player.name} />}
            onSignIn={
              p.isConfigured && !p.canClaim
                ? () => {
                    if (statsPlayer) rememberClaimIntent({ playerId: statsPlayer.player.id, playerName: statsPlayer.player.name })
                    setStatsPlayer(null)
                    p.onSignIn()
                  }
                : undefined
            }
          />
        </section>
      )}
      {dialog}
    </div>
  )
}
