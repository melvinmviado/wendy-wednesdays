import React, { useState } from 'react'
import { ArrowLeft, HelpCircle } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import type { PlayerScore } from '@/types/leaderboard'
import type { PairNight } from '@/types/pairs'
import { useWeeklyEntry } from '@/hooks/useWeeklyEntry'
import { useConfirm } from '@/components/ui/useConfirm'
import { Button } from '@/components/ui/Button'
import { useAdminContext, type AdminContext } from '@/pages/admin/adminContext'
import { SaveResultModal } from './SaveResultModal'
import { EntryBoard } from './weekly/EntryBoard'
import { EntryNotices } from './weekly/EntryNotices'
import { HelpModal } from './weekly/HelpModal'
import { BreakSaveConfirm } from './weekly/BreakSaveConfirm'
import { WeekPicker } from './weekly/WeekPicker'
import { parseSeasonWeek } from '@/utils/playerStats'

interface WeeklyEntryScreenProps {
  roster: PlayerScore[]
  /** Leaves the screen. Both admin pages send it to the admin dashboard, and the button says so. */
  onBack: () => void
  onLeaderboardUpdated: () => void
  onAddNewPlayerToRoster: (newPlayer: PlayerScore) => void
  /** No-points nights near today: saving asks first while there are any. */
  breakNights?: PairNight[]
}

export const WeeklyEntryScreen: React.FC<WeeklyEntryScreenProps> = ({
  roster,
  onBack,
  onLeaderboardUpdated,
  onAddNewPlayerToRoster,
  breakNights = [],
}) => {
  const { confirm, dialog } = useConfirm()
  // Admin pages share their toasts (for Undo); outside the admin layout there are none.
  const admin = useAdminContext() as AdminContext | undefined
  const navigate = useNavigate()
  // ?week=N (the results tab's "Edit week N" link) opens that week instead of the first unrecorded one
  const [params] = useSearchParams()
  const initialWeek = parseSeasonWeek(params.get('week'))
  const w = useWeeklyEntry({ roster, onLeaderboardUpdated, onAddNewPlayerToRoster, confirm, toast: admin?.toasts.push, initialWeek })
  const [helpOpen, setHelpOpen] = useState(false)
  const [confirmingBreak, setConfirmingBreak] = useState(false)
  const { selectedWeek, saving, saveResult, setSaveResult, handleSaveWeek } = w

  const saveWeek = async () => {
    if (breakNights.length > 0) setConfirmingBreak(true)
    else await handleSaveWeek()
  }

  // Leaving keeps the draft on this device when it could be stored; the copy says which it is
  const leave = async (go: () => void) => {
    if (w.isDirty) {
      const kept = w.hasStoredDraft()
      const ok = await confirm({
        title: `Leave Week ${selectedWeek} without saving?`,
        body: kept
          ? `Nothing has been saved yet. This device keeps your seating, and opening Week ${selectedWeek} again offers to restore it.`
          : `Nothing has been saved yet, and this device couldn't keep a copy. Your seating is lost if you leave.`,
        tone: kept ? 'primary' : 'danger',
        confirmLabel: 'Leave without saving',
        cancelLabel: 'Stay',
      })
      if (!ok) return
    }
    go()
  }

  return (
    <div className="@container mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <Button variant="secondary" onClick={() => void leave(onBack)}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Admin dashboard
        </Button>
        <div className="text-center">
          <h2 className="text-lg font-bold text-ink">Record results</h2>
          <p className="text-sm text-muted">Court cards: 2 teams per court</p>
        </div>
        <Button variant="secondary" onClick={() => setHelpOpen(true)}>
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          How it works
        </Button>
      </header>

      <WeekPicker
        selectedWeek={selectedWeek}
        recorded={w.recordedWeeks}
        recordedFailed={w.recordedFailed}
        disabled={saving}
        onSelect={(week) => void w.selectWeek(week)}
        playedOn={w.canSaveDate ? { value: w.playedOn, onChange: w.setPlayedOn } : undefined}
      />

      <EntryNotices w={w} />

      <EntryBoard w={{ ...w, handleSaveWeek: saveWeek }} rosterSize={roster.length} />

      {/* One always-mounted live region: where each player landed, removals and swaps */}
      <p className="sr-only" aria-live="polite">
        {w.announcement}
      </p>

      {confirmingBreak && (
        <BreakSaveConfirm
          nights={breakNights}
          weekNumber={selectedWeek}
          onCancel={() => setConfirmingBreak(false)}
          onConfirm={() => {
            setConfirmingBreak(false)
            void handleSaveWeek()
          }}
        />
      )}

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      <SaveResultModal
        result={saveResult}
        weekNumber={selectedWeek}
        onClose={() => setSaveResult(null)}
        onViewLeaderboard={() => void leave(() => navigate('/'))}
        onRetry={() => {
          setSaveResult(null)
          void handleSaveWeek()
        }}
      />

      {dialog}
    </div>
  )
}
