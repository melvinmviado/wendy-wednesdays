import { CalendarCog, CalendarDays, LayoutDashboard, LayoutGrid, Users, type LucideIcon } from 'lucide-react'
import { ADMIN_ROUTES, type AdminRoutePath } from './adminRoutes'

export interface AdminTask {
  id: 'event' | 'players' | 'setup' | 'courts'
  title: string
  /** The section nav's label. */
  short: string
  description: string
  path: AdminRoutePath
  icon: LucideIcon
}

/** The dashboard cards and the section nav. A new admin group is one entry here plus its route in AppRoutes. */
export const ADMIN_TASKS: readonly AdminTask[] = [
  { id: 'event', title: 'Weekly event', short: 'Weekly event', description: 'Enter results, manage the next RSVP list, add a player or guest.', path: ADMIN_ROUTES.event, icon: CalendarDays },
  { id: 'players', title: 'Players', short: 'Players', description: 'Add, rename or archive players and review name claims.', path: ADMIN_ROUTES.players, icon: Users },
  { id: 'courts', title: 'Court assignments', short: 'Courts', description: 'Review, adjust and publish the starting courts.', path: ADMIN_ROUTES.courts, icon: LayoutGrid },
  { id: 'setup', title: 'Event setup', short: 'Setup', description: 'Change the event and RSVP dates, and the starting courts.', path: ADMIN_ROUTES.setup, icon: CalendarCog },
]

export const DASHBOARD_TITLE = 'Admin dashboard'

/** The id of the Claims heading on the Players page: the dashboard's claims badge links to it. */
export const CLAIMS_SECTION_ID = 'claims-heading'

export type AdminSection = 'dashboard' | AdminTask['id']

/** The section nav, dashboard first. */
export const ADMIN_NAV: readonly { id: AdminSection; label: string; path: AdminRoutePath; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Dashboard', path: ADMIN_ROUTES.dashboard, icon: LayoutDashboard },
  ...ADMIN_TASKS.map(({ id, short, path, icon }) => ({ id, label: short, path, icon })),
]

const LEGACY_TITLES: Readonly<Record<string, string>> = {
  [ADMIN_ROUTES.results]: 'Enter weekly results',
  [ADMIN_ROUTES.events]: 'Event dates & RSVP',
  [ADMIN_ROUTES.claims]: 'Player name claims',
}

/** The section each earlier single-task page belongs to, for the nav's current item. */
const LEGACY_SECTIONS: Readonly<Record<string, AdminSection>> = {
  [ADMIN_ROUTES.results]: 'event',
  [ADMIN_ROUTES.events]: 'setup',
  [ADMIN_ROUTES.claims]: 'players',
}

const tidy = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname)

/** Title for a pathname, or null when it is not a known admin page. Tolerates a trailing slash. */
export function adminTitleFor(pathname: string): string | null {
  const path = tidy(pathname)
  if (path === ADMIN_ROUTES.dashboard) return DASHBOARD_TITLE
  return ADMIN_TASKS.find((t) => t.path === path)?.title ?? LEGACY_TITLES[path] ?? null
}

/** The nav section a pathname belongs to, or null for an unknown admin path. */
export function adminSectionFor(pathname: string): AdminSection | null {
  const path = tidy(pathname)
  if (path === ADMIN_ROUTES.dashboard) return 'dashboard'
  return ADMIN_TASKS.find((t) => t.path === path)?.id ?? LEGACY_SECTIONS[path] ?? null
}
