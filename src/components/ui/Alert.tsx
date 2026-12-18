import type { ReactNode } from 'react'
import { CheckCircle2, CircleAlert, Info, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react'
import { buttonClass } from './Button'

export type AlertTone = 'error' | 'warning' | 'info' | 'success'

const tones: Record<AlertTone, { box: string; icon: LucideIcon; iconClass: string }> = {
  error: { box: 'border-brand/60 bg-brand-soft', icon: CircleAlert, iconClass: 'text-brand-hover' },
  warning: { box: 'border-warn/50 bg-warn/10', icon: TriangleAlert, iconClass: 'text-warn' },
  info: { box: 'border-line bg-surface', icon: Info, iconClass: 'text-ink-soft' },
  success: { box: 'border-ok/50 bg-ok/10', icon: CheckCircle2, iconClass: 'text-ok' },
}

export interface AlertProps {
  tone?: AlertTone
  title?: ReactNode
  children?: ReactNode
  /** Adds a 44 px "Try again" button. */
  onRetry?: () => void
  retryLabel?: string
  className?: string
}

/** A notice box. Errors are role="alert"; the other tones are role="status". */
export function Alert({ tone = 'info', title, children, onRetry, retryLabel = 'Try again', className }: AlertProps) {
  const { box, icon: Icon, iconClass } = tones[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-col gap-3 rounded-xl border p-4 text-sm text-ink sm:flex-row sm:items-start${className ? ` ${className}` : ''} ${box}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconClass}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 wrap-break-word">
          {title && <p className="font-semibold text-ink">{title}</p>}
          {children && <div className={title ? 'mt-1 text-ink-soft' : 'text-ink-soft'}>{children}</div>}
        </div>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className={buttonClass({ variant: 'secondary', className: 'shrink-0 self-start' })}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </button>
      )}
    </div>
  )
}
