import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { ClaimActionResult, ClaimQueue } from '../../hooks/useClaimQueue'
import type { PendingClaim } from '../../types/claims'
import { Alert } from '@/components/ui/Alert'
import { LoadingState } from '@/components/ui/LoadingState'
import { ClaimRequestCard, claimantName } from './ClaimRequestCard'
import { InlineConfirm } from './InlineConfirm'

interface ClaimRequestsPanelProps {
  queue: ClaimQueue
  /** The admin page's toasts: success and failure of each action. Without it, failures show above the lists. */
  toast?: (kind: 'success' | 'error', message: string) => void
}

type Kind = 'request' | 'linked'
const heading = 'text-sm font-semibold text-ink-soft outline-none'

/** Pending requests grouped by player, so competing requests sit together. */
function groupByPlayer(requests: PendingClaim[]): PendingClaim[][] {
  const groups = new Map<string, PendingClaim[]>()
  for (const r of requests) groups.set(r.playerId, [...(groups.get(r.playerId) ?? []), r])
  return [...groups.values()]
}

/** The neighbour to focus once `id` leaves the list: the next one, else the previous one. */
const neighbour = (ids: string[], id: string) => {
  const i = ids.indexOf(id)
  return ids[i + 1] ?? ids[i - 1] ?? null
}

/** Admin-only: approve or reject pending claims, and unlink players that already have an account. */
export const ClaimRequestsPanel: React.FC<ClaimRequestsPanelProps> = ({ queue, toast }) => {
  const { enabled, requests, linked, loading, error, actionError, busyId, unavailable, reload } = queue
  const nodes = useRef({ request: new Map<string, HTMLElement>(), linked: new Map<string, HTMLElement>() })
  const headings = { request: useRef<HTMLHeadingElement>(null), linked: useRef<HTMLHeadingElement>(null) }
  const [after, setAfter] = useState<{ kind: Kind; id: string; next: string | null } | null>(null)
  const groups = useMemo(() => groupByPlayer(requests), [requests])

  // After an action: keep focus if the item is still there, else move it to the neighbour or the section heading.
  useEffect(() => {
    if (!after) return
    setAfter(null)
    const map = nodes.current[after.kind]
    if (map.get(after.id)?.isConnected) return
    const target = (after.next && map.get(after.next)) || headings[after.kind].current
    target?.focus()
  }, [after]) // headings are refs: stable

  const ref = (kind: Kind, id: string) => (el: HTMLElement | null) => {
    if (el) nodes.current[kind].set(id, el)
    else nodes.current[kind].delete(id)
  }

  const handle = async (kind: Kind, id: string, action: () => Promise<ClaimActionResult>, success: string) => {
    const ids = kind === 'request' ? groups.flat().map((r) => r.id) : linked.map((p) => p.playerId)
    nodes.current[kind].get(id)?.focus() // hold focus on the item while its buttons are disabled
    const res = await action()
    if (res.ok) toast?.('success', success)
    else toast?.('error', res.message)
    setAfter({ kind, id, next: neighbour(ids, id) })
  }

  if (!enabled || unavailable) {
    return (
      <Alert tone="info" title="Name claims aren't available here">
        {unavailable ? "This database doesn't have the claims feature set up yet." : 'Name claims need the database: demo mode has none.'}
      </Alert>
    )
  }
  if (loading && requests.length === 0 && linked.length === 0) return <LoadingState label="Loading claims…" />
  // Only the first load replaces the panel; a failed refresh keeps the lists (and any open question)
  if (error && !queue.loaded) return <Alert tone="error" title="Couldn't load claims" onRetry={() => void reload()}>{error}</Alert>

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <Alert tone="warning" title="Couldn't refresh claims" onRetry={() => void reload()}>
          Showing the list from the last successful load. {error}
        </Alert>
      )}
      {actionError && !toast && <Alert tone="error">{actionError}</Alert>}
      <section aria-labelledby="pending-claims-heading" className="flex flex-col gap-2">
        <h3 id="pending-claims-heading" ref={headings.request} tabIndex={-1} className={heading}>
          Pending requests ({requests.length})
        </h3>
        {requests.length === 0 && <p className="text-sm text-muted">No requests waiting.</p>}
        {groups.map((group) => (
          <div key={group[0].playerId} className="flex flex-col gap-2">
            {group.length > 1 && (
              <p className="text-sm text-ink-soft">
                {group.length} people asked for <strong className="text-ink">{group[0].playerName}</strong>. Approving one declines the others.
              </p>
            )}
            {group.map((r) => (
              <ClaimRequestCard
                key={r.id}
                request={r}
                busy={busyId === r.id}
                disabled={busyId !== null}
                nodeRef={ref('request', r.id)}
                onApprove={() => void handle('request', r.id, () => queue.approve(r.id), `Linked ${claimantName(r.requesterName)} to ${r.playerName}.`)}
                onReject={() => void handle('request', r.id, () => queue.reject(r.id), `Declined ${claimantName(r.requesterName)}'s request for ${r.playerName}.`)}
              />
            ))}
          </div>
        ))}
      </section>

      <section aria-labelledby="linked-players-heading" className="flex flex-col gap-2">
        <h3 id="linked-players-heading" ref={headings.linked} tabIndex={-1} className={heading}>
          Linked players ({linked.length})
        </h3>
        {linked.length === 0 && <p className="text-sm text-muted">No players are linked to an account yet.</p>}
        {linked.map((p) => (
          <div key={p.playerId} ref={ref('linked', p.playerId)} tabIndex={-1} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 outline-none focus-visible:outline-2 focus-visible:outline-ink">
            <p className="min-w-0 text-sm text-ink [overflow-wrap:anywhere]">
              <strong>{p.playerName}</strong> <span className="text-muted">is {claimantName(p.userName)}</span>
            </p>
            <InlineConfirm
              disabled={busyId !== null}
              trigger={<>Unlink{' '}<span className="sr-only">{p.playerName}</span></>}
              confirmLabel={<>Unlink {p.playerName}</>}
              cancelLabel="Keep link"
              onConfirm={() => void handle('linked', p.playerId, () => queue.unlink(p.playerId), `Unlinked ${p.playerName} from ${claimantName(p.userName)}.`)}
            />
          </div>
        ))}
      </section>
    </div>
  )
}
