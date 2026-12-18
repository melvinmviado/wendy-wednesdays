import { Link } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { useAdminContext } from './adminContext'
import { ADMIN_TASKS } from './adminTasks'
import { CLAIMS_SECTION_ID } from './adminRoutes'
import { DashboardExports } from './DashboardExports'
import { TonightStrip } from './TonightStrip'
import { buildTonightLines } from './tonightStatus'
import { adminBadges, type AdminBadge } from './useAdminBadges'
import { useTonightStatus } from './useTonightStatus'

const BADGE: Record<AdminBadge['tone'], string> = {
  action: 'bg-brand text-brand-ink',
  neutral: 'border border-line bg-raised text-ink-soft',
}

/** Hub: "At a glance" status, one card per admin group (driven by ADMIN_TASKS), and CSV downloads. */
export function AdminDashboard() {
  const { claimQueue, toasts } = useAdminContext()
  const { isConfigured } = useAuth()
  const status = useTonightStatus()
  const badges = adminBadges(claimQueue, status)

  return (
    <>
      <TonightStrip lines={buildTonightLines(status)} />
      <ul aria-label="Admin tasks" className="grid grid-cols-1 gap-3">
        {ADMIN_TASKS.map(({ id, title, description, path, icon: Icon }) => {
          const badge = badges[id]
          // With claims waiting, the Players card goes straight to them.
          const to = id === 'players' && badge ? `${path}#${CLAIMS_SECTION_ID}` : path
          return (
            <li key={id}>
              <Link to={to} className="flex h-full min-h-11 items-start gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:bg-raised">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ink-soft" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{title}</span>
                  <span className="mt-1 block text-sm text-ink-soft">{description}</span>
                </span>
                {badge && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${BADGE[badge.tone]}`}>{badge.text}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
      <DashboardExports toast={toasts.push} hasDatabase={isConfigured} />
    </>
  )
}
