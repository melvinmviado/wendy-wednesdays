import React from 'react'
import { Check, ChevronUp, LayoutGrid, Radio, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { LoadingState } from '@/components/ui/LoadingState'
import type { DockView } from '../../utils/rsvpDockView'
import { DockRow } from './DockShell'

interface RsvpBarProps {
  view: DockView
  busy: boolean
  /** A cancel is waiting out its undo window: the primary button reads "Undo" (same handler). */
  undoing?: boolean
  /** "Try again" was pressed and the read is still running. */
  retrying?: boolean
  /** The retry also failed: say so instead of looking unchanged. */
  retryFailed?: boolean
  onOpenSheet: () => void
  /** I'm in, Join waitlist when the run is full, or Undo inside the undo window. */
  onJoin: () => void
  onCancel: () => void
  onRetry: () => void
  /** The run's Court Board, once its courts are published. */
  courtsHref?: string | null
}

// Every control is at least 44px tall: this is tapped one-handed, often in a hurry.
const summary = 'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg text-left text-ink hover:text-brand-hover'
const pill = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap'
const join = `${pill} cursor-pointer bg-brand text-brand-ink hover:bg-brand-strong motion-safe:active:scale-[0.97] transition-colors disabled:cursor-not-allowed disabled:opacity-50`
const status = `${pill} border border-ok bg-surface text-ok motion-safe:animate-dialog-in`
const cancelBtn =
  'inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline'

const CourtsLink: React.FC<{ href: string }> = ({ href }) => (
  <a href={href} className={`${pill} border border-line bg-surface text-ink hover:bg-raised`}>
    <LayoutGrid className="h-4 w-4" aria-hidden="true" /> Courts
  </a>
)

/** Line 1 (date and count) may truncate; line 2's countdown never does, it is the most urgent fact. */
const TwoLines: React.FC<{ title: string; detail: string; urgent: boolean }> = ({ title, detail, urgent }) => (
  <span className="flex min-w-0 flex-1 flex-col leading-tight" aria-hidden="true">
    <span className="truncate text-sm font-semibold">{title}</span>
    <span className={urgent ? 'shrink-0 whitespace-nowrap text-xs font-semibold text-ink' : 'truncate text-xs text-muted'}>{detail}</span>
  </span>
)

const MyStatus: React.FC<{ going: boolean; position: number | null }> = ({ going, position }) => (
  <span className={status}>
    {going ? (
      <>
        <Check className="h-4 w-4" aria-hidden="true" /> Going
      </>
    ) : (
      <>Waitlist #{position}</>
    )}
  </span>
)

/** The dock's two lines and its one action. All the rules live in getDockView; this only draws them. */
export const RsvpBar: React.FC<RsvpBarProps> = ({ view, busy, undoing = false, retrying = false, retryFailed = false, onOpenSheet, onJoin, onCancel, onRetry, courtsHref }) => {
  if (view.kind === 'loading') {
    return (
      <DockRow>
        <LoadingState label="Loading this week's run…" />
      </DockRow>
    )
  }
  if (view.kind === 'error') {
    return (
      <DockRow>
        <p role="alert" className="min-w-0 flex-1 text-sm leading-tight text-ink-soft">
          {retryFailed ? "Still can't reach the server." : "Couldn't load this week's RSVPs."}
        </p>
        <Button onClick={onRetry} busy={retrying} className="shrink-0 rounded-full font-bold">
          {retrying ? 'Trying…' : 'Try again'}
        </Button>
      </DockRow>
    )
  }

  const primary = (text: React.ReactNode) => (
    <button type="button" data-dock-primary onClick={onJoin} disabled={busy} className={join}>
      {undoing ? (
        <>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Undo
        </>
      ) : (
        text
      )}
    </button>
  )

  return (
    <DockRow>
      <button type="button" onClick={onOpenSheet} className={summary} aria-label={view.label}>
        {view.kind === 'live' && <Radio className="h-5 w-5 shrink-0 text-brand-hover motion-safe:animate-pulse" aria-hidden="true" />}
        <TwoLines title={view.title} detail={view.detail} urgent={view.urgent} />
        <ChevronUp className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </button>

      {view.kind === 'open' && primary(<>I'm in <span aria-hidden="true">🏓</span></>)}
      {view.kind === 'full' && primary(<>Join waitlist (#{view.joinNumber})</>)}
      {(view.kind === 'going' || view.kind === 'waitlisted') && (
        <>
          <MyStatus going={view.kind === 'going'} position={view.kind === 'waitlisted' ? view.waitlistPosition : null} />
          <button type="button" data-dock-primary onClick={onCancel} disabled={busy} className={cancelBtn} aria-label={view.kind === 'going' ? 'Cancel my spot' : 'Leave the waitlist'}>
            Cancel
          </button>
        </>
      )}
      {/* Read-only: nothing can change after the cutoff, so there is nothing to tap. */}
      {view.kind === 'locked' && view.mine && <MyStatus going={view.mine === 'going'} position={view.waitlistPosition} />}
      {courtsHref && <CourtsLink href={courtsHref} />}
    </DockRow>
  )
}
