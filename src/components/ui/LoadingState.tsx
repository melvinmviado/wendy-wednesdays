import { Loader2 } from 'lucide-react'

/** The shared spinner: decorative, and still under reduced motion. */
export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <Loader2 className={`shrink-0 motion-safe:animate-spin ${className}`} aria-hidden="true" />
}

export interface LoadingStateProps {
  label?: string
  /** A bordered box (for a whole panel) instead of a plain line. */
  boxed?: boolean
  className?: string
}

/** Spinner plus text in a role="status" line. */
export function LoadingState({ label = 'Loading…', boxed = false, className }: LoadingStateProps) {
  const box = boxed ? 'rounded-xl border border-line bg-surface p-6' : 'py-6'
  return (
    <p role="status" className={`flex items-center justify-center gap-2 text-sm text-muted ${box}${className ? ` ${className}` : ''}`}>
      <Spinner />
      {label}
    </p>
  )
}
