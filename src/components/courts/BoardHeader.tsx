import React, { useMemo } from 'react'
import { Eye, EyeOff, History, RefreshCw } from 'lucide-react'
import { formatEventDateTime } from '@/lib/datetime'
import type { BoardData } from '@/lib/courtBoard'
import { Button } from '@/components/ui/Button'
import { useConfirm } from '@/components/ui/useConfirm'
import { publishWarnings, rsvpMismatch, type BoardIssues } from '@/utils/courtBoardModel'
import { BoardShareLinks } from './BoardShareLinks'
import { BoardWarnings } from './BoardWarnings'

interface BoardHeaderProps {
  board: BoardData
  issues: BoardIssues
  /** Which way a publish change is going while the server answers. */
  publishing: 'publish' | 'unpublish' | null
  regenerating: boolean
  timeZone: string
  onPublish: (publish: boolean) => void
  onRegenerate: () => Promise<void>
  onActivity: () => void
}

/** Published is good news (green); a draft is a "to do" (gold), so red keeps meaning "problem". */
export const StateBadge: React.FC<{ state: BoardData['state'] }> = ({ state }) =>
  state === 'published' ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/50 px-2.5 py-1 text-xs font-bold text-ok">
      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Published
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-warn/50 bg-warn/10 px-2.5 py-1 text-xs font-bold text-ink">
      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Draft - not visible to players
    </span>
  )

/** "Draft generated Tue, Nov 24, 8:05 PM EST" / "Published …", and the auto-publish setting. */
function boardTimes(board: BoardData, timeZone: string): string {
  const when = (iso: string | null) => (iso ? ` ${formatEventDateTime(iso, timeZone)}` : '')
  const state =
    board.state === 'published' ? `Published${when(board.publishedAt)}` : board.generatedAt ? `Draft generated${when(board.generatedAt)}` : 'Draft'
  return `${state} • Auto-publish ${board.autoPublish ? 'on' : 'off'}`
}

/** Status, the board's actions (each consequential one asks first), share links, and warnings. */
export const BoardHeader: React.FC<BoardHeaderProps> = ({ board, issues, publishing, regenerating, timeZone, onPublish, onRegenerate, onActivity }) => {
  const { confirm, dialog } = useConfirm()
  const blocked = issues.duplicates.length > 0
  const published = board.state === 'published'
  // Checked against the board as it is now, so a fix made here clears its line at once.
  const mismatch = useMemo(() => rsvpMismatch(board.entries, board.rsvpChanges ?? []), [board.entries, board.rsvpChanges])

  const togglePublish = async () => {
    if (published) {
      const ok = await confirm({
        title: 'Unpublish the board?',
        body: 'Players and the TV board stop seeing the courts until you publish again.',
        confirmLabel: 'Unpublish',
        tone: 'danger',
      })
      if (ok) onPublish(false)
      return
    }
    const warnings = publishWarnings(issues, mismatch)
    if (warnings.length > 0) {
      const ok = await confirm({
        title: 'Publish with warnings?',
        body: (
          <>
            <p>Players will see the board as it is:</p>
            <ul className="mt-2 list-disc pl-5 text-ink">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </>
        ),
        confirmLabel: 'Publish anyway',
      })
      if (!ok) return
    }
    onPublish(true)
  }

  const askRegenerate = async () => {
    const ok = await confirm({
      title: 'Regenerate the board?',
      body: (
        <div className="flex flex-col gap-2">
          <p>This builds a new board from the current RSVP list and season ranks, replacing this one.</p>
          <p className={board.manuallyEdited ? 'font-semibold text-ink' : ''}>
            {board.manuallyEdited ? 'Your manual edits will be lost.' : 'Any manual edits are lost.'}
          </p>
          {published && !board.autoPublish && (
            <p className="font-semibold text-ink">The new board starts as a draft, so players stop seeing courts until you publish it again.</p>
          )}
        </div>
      ),
      confirmLabel: 'Regenerate',
      cancelLabel: 'Keep this board',
      tone: 'danger',
    })
    if (ok) void onRegenerate()
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <StateBadge state={board.state} />
            {board.manuallyEdited && <span className="text-xs text-ink-soft">Edited by hand</span>}
          </div>
          <p className="text-xs text-muted">{boardTimes(board, timeZone)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onActivity}>
            <History className="h-4 w-4" aria-hidden="true" /> Activity
          </Button>
          <Button onClick={() => void askRegenerate()} disabled={regenerating}>
            <RefreshCw className={`h-4 w-4 ${regenerating ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
            {regenerating ? 'Regenerating…' : 'Regenerate'}
          </Button>
          <Button
            variant={published ? 'danger' : 'primary'}
            onClick={() => void togglePublish()}
            busy={publishing !== null}
            disabled={!published && blocked}
          >
            {publishing === null && (published ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />)}
            {publishing === 'publish' ? 'Publishing…' : publishing === 'unpublish' ? 'Unpublishing…' : published ? 'Unpublish' : 'Publish'}
          </Button>
        </div>
      </div>
      <BoardShareLinks sessionDate={board.sessionDate} published={published} />
      <BoardWarnings issues={issues} mismatch={mismatch} />
      {dialog}
    </div>
  )
}
