import React from 'react'
import { BadgeCheck, Clock, Mail, ShieldCheck, UserRound, XCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMyClaim } from '../../hooks/useClaimStatus'
import { summarizeMyClaim, type ClaimSummaryTone } from '../../utils/claimSummary'

const toneIcon: Record<ClaimSummaryTone, React.ReactNode> = {
  linked: <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden="true" />,
  pending: <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden="true" />,
  declined: <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-hover" aria-hidden="true" />,
  none: null,
}

/** Email, account type, and which leaderboard player the account is linked to (or where the claim stands). */
export const ProfileDetails: React.FC = () => {
  const { user, isAdmin, isConfigured } = useAuth()
  const claimsOn = isConfigured && !!user && !user.is_anonymous
  const { state, reload } = useMyClaim(claimsOn && user ? user.id : null)

  return (
    <dl className="text-sm border-t border-line pt-4 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <dt className="flex items-center gap-2 text-ink-soft"><Mail className="w-4 h-4" aria-hidden="true" /> Email</dt>
        <dd className="text-ink truncate">{user?.email ?? 'Not set'}</dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className="flex items-center gap-2 text-ink-soft"><ShieldCheck className="w-4 h-4" aria-hidden="true" /> Account</dt>
        <dd className="text-ink">{isAdmin ? 'Admin' : 'Player'}</dd>
      </div>
      {state.phase !== 'off' && (
        <div className="flex items-start justify-between gap-3">
          <dt className="flex shrink-0 items-center gap-2 text-ink-soft"><UserRound className="w-4 h-4" aria-hidden="true" /> Leaderboard</dt>
          <dd className="min-w-0 text-right text-ink">
            {state.phase === 'loading' && <span className="text-muted">Checking…</span>}
            {state.phase === 'error' && (
              <span className="flex flex-wrap items-center justify-end gap-x-2">
                <span className="text-ink-soft">{state.message}</span>
                <button type="button" onClick={reload} className="min-h-11 cursor-pointer font-semibold text-ink underline underline-offset-2">
                  Try again
                </button>
              </span>
            )}
            {state.phase === 'ready' && (() => {
              const s = summarizeMyClaim(state.my)
              return (
                <span className="inline-flex items-start justify-end gap-1.5 text-left wrap-break-word" data-tone={s.tone}>
                  {toneIcon[s.tone]}
                  <span>{s.text}</span>
                </span>
              )
            })()}
          </dd>
        </div>
      )}
    </dl>
  )
}
