import { Check } from 'lucide-react'
import type { useAdminRsvpPanel } from '@/hooks/useAdminRsvpPanel'

/**
 * The outcome of the last admin change to the RSVP list. Both live regions stay mounted so a
 * message is announced when it appears. Used by the add tools and, on a Fixed Pairing Night
 * (no add tools), on its own so a failed removal still says so.
 */
export function RsvpAdminNotice({ notice }: { notice: ReturnType<typeof useAdminRsvpPanel>['notice'] }) {
  return (
    <>
      <p role="status" aria-live="polite" className={notice?.kind === 'success' ? 'flex items-center gap-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]' : 'sr-only'}>
        {notice?.kind === 'success' && (
          <>
            <Check className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
            {notice.text}
          </>
        )}
      </p>
      <div role="alert" className={notice?.kind === 'error' ? 'text-sm text-brand-hover [overflow-wrap:anywhere]' : 'sr-only'}>
        {notice?.kind === 'error' && notice.text}
      </div>
    </>
  )
}
