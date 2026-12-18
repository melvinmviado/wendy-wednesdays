import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export interface EmptyStateProps {
  title: ReactNode
  children?: ReactNode
  icon?: LucideIcon
  /** A button or link shown under the text. */
  action?: ReactNode
  className?: string
}

/** "Nothing here yet": a dashed box with an optional icon, text and action. */
export function EmptyState({ title, children, icon: Icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center${className ? ` ${className}` : ''}`}
    >
      {Icon && <Icon className="h-6 w-6 text-muted" aria-hidden="true" />}
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="text-sm text-muted">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
