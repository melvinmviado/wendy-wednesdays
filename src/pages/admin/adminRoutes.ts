/** Every admin URL. Navigate with these, never with string literals. */
export const ADMIN_ROUTES = {
  dashboard: '/admin',
  event: '/admin/event',
  players: '/admin/players',
  setup: '/admin/setup',
  courts: '/admin/courts',
  // Earlier single-task pages: still routed (the leaderboard's "Record Week" button and the results tab's "Edit week N" use results).
  results: '/admin/results',
  events: '/admin/events',
  claims: '/admin/claims',
} as const

/** The id of the Claims heading on the Players page: the dashboard's claims badge links to it. */
export const CLAIMS_SECTION_ID = 'claims-heading'

/**
 * Results entry opened on one week, for corrections: /admin/results?week=N (WeeklyEntryScreen reads
 * `week` on both entry pages). The results page has only the entry, so nothing loads above it.
 */
export const adminResultsWeekHref = (week: number) => `${ADMIN_ROUTES.results}?week=${week}`

export type AdminRoutePath = (typeof ADMIN_ROUTES)[keyof typeof ADMIN_ROUTES]
