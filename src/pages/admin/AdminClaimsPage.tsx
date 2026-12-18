import { ClaimRequestsPanel } from '../../components/claims/ClaimRequestsPanel'
import { useAdminContext } from './adminContext'

export function AdminClaimsPage() {
  const { claimQueue, toasts } = useAdminContext()
  return <ClaimRequestsPanel queue={claimQueue} toast={toasts.push} />
}
