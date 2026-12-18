import { useEffect, useMemo, useRef } from 'react'
import { useLocation } from 'react-router'
import { AddPlayerForm } from '../../components/admin/AddPlayerForm'
import { PlayerAdminDialogs } from '../../components/admin/PlayerAdminDialogs'
import { PlayerList } from '../../components/admin/PlayerList'
import { ClaimRequestsPanel } from '../../components/claims/ClaimRequestsPanel'
import { usePlayersAdmin } from '../../hooks/usePlayersAdmin'
import { useAdminContext } from './adminContext'
import { CLAIMS_SECTION_ID } from './adminRoutes'

const heading = 'text-lg font-bold text-ink'

/** Players: add, search / rename / archive / restore / delete, and claim review. */
export function AdminPlayersPage() {
  const { toasts, claimQueue } = useAdminContext()
  const p = usePlayersAdmin(toasts)
  const pending = claimQueue.unavailable ? 0 : claimQueue.requests.length
  const linkedIds = useMemo(() => new Set(claimQueue.linked.map((l) => l.playerId)), [claimQueue.linked])
  const claimsRef = useRef<HTMLHeadingElement>(null)
  // After an archive or delete the row that opened the dialog is gone: focus comes back here
  const playersHeadingRef = useRef<HTMLHeadingElement>(null)
  const { hash } = useLocation()

  // The dashboard's claims badge links here with #claims-heading: bring that section into view and focus.
  useEffect(() => {
    if (hash === `#${CLAIMS_SECTION_ID}`) claimsRef.current?.focus()
  }, [hash])

  return (
    <>
      {pending > 0 && (
        <a href={`#${CLAIMS_SECTION_ID}`} onClick={(e) => {
            e.preventDefault()
            claimsRef.current?.focus()
          }}
          className="inline-flex min-h-11 w-fit items-center rounded-lg text-sm font-semibold text-ink underline underline-offset-2">
          {pending === 1 ? '1 name claim is waiting' : `${pending} name claims are waiting`}: review
        </a>
      )}

      <section aria-labelledby="add-heading" className="flex flex-col gap-3">
        <h2 id="add-heading" className={heading}>Add player</h2>
        <AddPlayerForm onAdd={p.add} activePlayers={p.admin.activePlayers} archivedPlayers={p.admin.archived} onRestore={p.admin.restore} archivedUnknown={!!p.admin.archivedError} />
      </section>

      <section aria-labelledby="players-heading" className="flex flex-col gap-3">
        <h2 id="players-heading" ref={playersHeadingRef} tabIndex={-1} className={heading}>Players</h2>
        <PlayerList
          activeRows={p.activeRows}
          archivedRows={p.archivedRows}
          activeCount={p.activeCount}
          archivedCount={p.archivedCount}
          admin={p.admin}
          linkedIds={linkedIds}
          query={p.query}
          onQuery={p.setQuery}
          loading={p.loading}
          error={p.error}
          onRetry={p.retry}
        />
      </section>

      <section aria-labelledby={CLAIMS_SECTION_ID} className="flex flex-col gap-3">
        <h2 id={CLAIMS_SECTION_ID} ref={claimsRef} tabIndex={-1} className={`${heading} flex scroll-mt-4 items-center gap-2 outline-none`}>
          Claims
          {pending > 0 && (
            <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-ink" aria-label={`${pending} pending`}>
              {pending}
            </span>
          )}
        </h2>
        <ClaimRequestsPanel queue={claimQueue} toast={toasts.push} />
      </section>

      <PlayerAdminDialogs admin={p.admin} roles={p.roles} returnFocusRef={playersHeadingRef} />
    </>
  )
}
