import React, { useCallback, useMemo, useState } from 'react'
import { courtBoardApi, type CourtBoardApi } from '@/lib/courtBoard'
import type { CourtAssignmentsApi } from '@/lib/courtSettings'
import { Alert } from '@/components/ui/Alert'
import { LoadingState } from '@/components/ui/LoadingState'
import { useCourtBoardEditor } from '@/hooks/useCourtBoardEditor'
import type { ToastApi } from '@/hooks/useToasts'
import { getScheduleTimestamps } from '@/utils/rsvpSchedule'
import { ActivityDrawer } from './ActivityDrawer'
import { BoardHeader } from './BoardHeader'
import { EmptyBoard } from './EmptyBoard'
import { useCanDrag } from './boardDnd'
import { CourtCard, type BoardControls } from './CourtCard'
import { SeatPicker } from './SeatPicker'
import { SelectionBar } from './SelectionBar'
import { SittingOutTray } from './SittingOutTray'

interface CourtBoardEditorProps {
  sessionDate: string
  timeZone: string
  toast: ToastApi['push']
  api?: CourtBoardApi
  generate?: CourtAssignmentsApi['generate']
  /** The run's RSVP cutoff (the empty board's Generate now opens then). Defaults to the built-in schedule. */
  lockAt?: Date
  /** The server-corrected clock, when the page has one. */
  now?: Date
  /** Court settings for the empty board's Generate now (tests inject one). */
  settingsApi?: CourtAssignmentsApi
  databaseReady?: boolean
}

/** The admin court assignment editor for one run: courts top to bottom, then the tray. */
export const CourtBoardEditor: React.FC<CourtBoardEditorProps> = ({
  sessionDate, timeZone, toast, api = courtBoardApi, generate, lockAt, now, settingsApi, databaseReady,
}) => {
  const e = useCourtBoardEditor(sessionDate, { toast, api, generate })
  const draggable = useCanDrag()
  const [activityOpen, setActivityOpen] = useState(false)
  const loadCandidates = useCallback(() => api.candidates(sessionDate), [api, sessionDate])
  const loadActivity = useCallback(() => api.activity(sessionDate), [api, sessionDate])
  const entries = e.board?.entries
  const onBoard = useMemo(() => new Set((entries ?? []).map((x) => x.id)), [entries])
  const duplicateIds = useMemo(() => new Set(e.issues.duplicates.map((p) => p.id)), [e.issues])
  const selected = entries?.find((x) => x.id === e.selectedId) ?? null

  if (e.loading) return <LoadingState label="Loading the board…" />
  if (!e.board) {
    return e.error ? (
      <Alert tone="error" title="Couldn't load the board." onRetry={() => void e.refetch(true)}>{e.error.message}</Alert>
    ) : (
      <EmptyBoard
        sessionDate={sessionDate}
        timeZone={timeZone}
        lockAt={lockAt ?? getScheduleTimestamps(sessionDate).cutoffAt}
        now={now ?? new Date()}
        toast={toast}
        onGenerated={() => e.refetch(true)}
        api={settingsApi}
        databaseReady={databaseReady}
      />
    )
  }

  const controls: BoardControls = { selected, duplicateIds, draggable, onTapPlayer: e.tapPlayer, onTapSeat: e.tapSeat, onDrop: e.drop }
  const seat = e.pickerSeat

  return (
    <div className="flex flex-col gap-4">
      <BoardHeader
        board={e.board}
        issues={e.issues}
        publishing={e.publishing}
        regenerating={e.regenerating}
        timeZone={timeZone}
        onPublish={(publish) => void e.setPublished(publish)}
        onRegenerate={e.regenerate}
        onActivity={() => setActivityOpen(true)}
      />
      {e.error && (
        <Alert tone="warning" title="Couldn't refresh the board. It may be out of date." onRetry={() => void e.refetch(true)}>
          {e.error.message}
        </Alert>
      )}
      <p className="text-sm text-ink-soft">
        Tap a player, then another player to swap them{draggable ? ', or drag one onto another' : ''}. Changes save as you go.
      </p>

      <ol aria-label="Courts, top to bottom" className="flex flex-col gap-3">
        {e.view.courts.map((court, i, all) => (
          <CourtCard
            key={court.position}
            court={court}
            edge={i === 0 ? 'TOP' : i === all.length - 1 ? 'BOTTOM' : null}
            controls={controls}
          />
        ))}
      </ol>
      <SittingOutTray tray={e.view.tray} controls={controls} />

      {selected && <SelectionBar selected={selected} onRemove={e.removeSelected} onTakeOff={e.takeOffSelected} onCancel={e.clearSelection} />}
      {seat && (
        <SeatPicker
          title={`Fill court ${e.courtOrder[seat.courtPosition]}, seat ${seat.slot + 1}`}
          tray={e.view.tray}
          onBoard={onBoard}
          loadCandidates={loadCandidates}
          onPick={e.fillSeat}
          onClose={e.closePicker}
        />
      )}
      {activityOpen && (
        <ActivityDrawer load={loadActivity} refreshKey={e.board} timeZone={timeZone} onClose={() => setActivityOpen(false)} />
      )}
    </div>
  )
}
