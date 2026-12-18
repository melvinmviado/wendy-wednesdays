import React, { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Shuffle } from 'lucide-react'
import { formatEventDateTime, localDateInZone } from '@/lib/datetime'
import { SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'
import type { BoardMeta, CourtResult, GenerateSummary } from '@/lib/courtSettings'
import type { ToastOptions } from '@/hooks/useToasts'
import { Button, buttonClass } from '@/components/ui/Button'
import { useConfirm } from '@/components/ui/useConfirm'
import { describeGenerated } from '@/utils/courtActivity'

interface GenerateBoardSectionProps {
  meta: BoardMeta | null
  /** Court numbers are saved for this run or an earlier one. */
  hasRange: boolean
  autoPublish: boolean
  /** The run's RSVP cutoff: rsvp_cutoff_at in the database, getScheduleTimestamps here. */
  lockAt: Date
  now: Date
  timeZone: string
  /** False in the demo, which has no database to generate in. */
  databaseReady: boolean
  generate: (force: boolean) => Promise<CourtResult<GenerateSummary>>
  toast: (kind: 'success' | 'error', message: string, options?: ToastOptions) => unknown
  /**
   * Where the board is reviewed and published (the courts page for this run). Shown as a link while
   * a board exists, and as the action on the success toast. Left out on the courts page itself.
   */
  review?: { to: string; open: () => void }
  /** The run's date ("YYYY-MM-DD"). Once that day is over in Toronto, Generate is off: it is for a coming run. */
  sessionDate?: string
}

/** Board status for the run, and "Generate now" (with a confirm when a board already exists). */
export const GenerateBoardSection: React.FC<GenerateBoardSectionProps> = (p) => {
  const [busy, setBusy] = useState(false)
  const { confirm, dialog } = useConfirm()
  const exists = !!p.meta && p.meta.state !== 'none'
  const when = (iso: string | null) => (iso ? formatEventDateTime(iso, p.timeZone) : '')

  const ended = !!p.sessionDate && localDateInZone(p.now, SESSION_TIME_ZONE) > p.sessionDate
  const blocked = ended
    ? 'This run is over. Boards are only generated for a coming run.'
    : !p.databaseReady
      ? 'Generating needs the database. Connect Supabase to try it.'
      : !p.hasRange
      ? 'Save the court numbers first.'
      : p.now < p.lockAt
        ? `RSVPs close ${when(p.lockAt.toISOString())}. The board is generated automatically within a few minutes after that, or you can generate it here then.`
        : null

  const run = async () => {
    setBusy(true)
    // A board changed by hand is only replaced with force; the confirm already asked.
    const result = await p.generate(!!p.meta?.manuallyEdited)
    setBusy(false)
    if (!result.ok) {
      p.toast('error', result.error.message)
      return
    }
    const review = p.review
    if (review) p.toast('success', describeGenerated(result.data), { action: { label: 'Review board', onClick: review.open }, durationMs: 8000 })
    else p.toast('success', describeGenerated(result.data))
  }

  const start = async () => {
    if (!exists || !p.meta) return void run()
    await confirm({
      title: 'Replace the current board?',
      body: (
        <div className="flex flex-col gap-2">
          <p>This run already has a {p.meta.state} board. Generating again builds a new one from the current RSVP list and season ranks.</p>
          {p.meta.manuallyEdited && <p className="font-semibold text-ink">It was changed by hand, and those changes will be lost.</p>}
          {p.meta.state === 'published' && !p.autoPublish && (
            <p className="font-semibold text-ink">The new board starts as a draft, so players stop seeing courts until it is published again.</p>
          )}
        </div>
      ),
      confirmLabel: 'Replace board',
      cancelLabel: 'Keep current board',
      tone: 'danger',
      action: run,
    })
  }

  const status =
    !p.meta || p.meta.state === 'none'
      ? 'No board for this run yet.'
      : p.meta.state === 'draft'
        ? `Draft generated ${when(p.meta.generatedAt)}. Only admins can see it.`
        : `Published ${when(p.meta.publishedAt)}. Players can see it.`

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <p className="text-sm text-ink">
        {status}
        {p.meta?.manuallyEdited && exists && <span className="text-ink-soft"> Changed by hand since.</span>}
      </p>
      {blocked && <p className="text-sm text-ink-soft">{blocked}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {exists && p.review && (
          <Link to={p.review.to} className={buttonClass({ variant: p.meta?.state === 'draft' ? 'primary' : 'secondary' })}>
            {p.meta?.state === 'draft' ? 'Review and publish the board' : 'Open the board'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
        <Button variant={exists ? 'secondary' : 'primary'} disabled={!!blocked} busy={busy} onClick={() => void start()}>
          {!busy && <Shuffle className="h-4 w-4" aria-hidden="true" />}
          {busy ? 'Generating…' : 'Generate now'}
        </Button>
      </div>
      {dialog}
    </div>
  )
}
