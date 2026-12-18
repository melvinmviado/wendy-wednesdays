import { courtBoardPath } from '@/lib/publicCourtBoard'
import { ADMIN_ROUTES } from '@/pages/admin/adminRoutes'

/** The admin court editor for one run: /admin/courts?date=YYYY-MM-DD. */
export const adminCourtsHref = (sessionDate: string) => `${ADMIN_ROUTES.courts}?date=${sessionDate}`

/** The public board for one run, and its TV mode. */
export const publicBoardHref = (sessionDate: string) => courtBoardPath(sessionDate)
export const tvBoardHref = (sessionDate: string) => `${courtBoardPath(sessionDate)}?tv=1`
