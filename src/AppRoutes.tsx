import { lazy, Suspense, type ComponentType } from 'react'
import { Route, Routes } from 'react-router'
import App from './App'
import { LoadingState } from './components/ui/LoadingState'

/** A route component that is downloaded on first visit. Pages use named exports. */
function page<M>(load: () => Promise<M>, pick: (m: M) => ComponentType) {
  return lazy(() => load().then((m) => ({ default: pick(m) })))
}

// Everything under /admin (and the rules page) is split out of the public bundle: most visitors
// only ever see the leaderboard.
const AdminLayout = page(() => import('./pages/admin/AdminLayout'), (m) => m.AdminLayout)
const AdminDashboard = page(() => import('./pages/admin/AdminDashboard'), (m) => m.AdminDashboard)
const AdminEventPage = page(() => import('./pages/admin/AdminEventPage'), (m) => m.AdminEventPage)
const AdminEventsPage = page(() => import('./pages/admin/AdminEventsPage'), (m) => m.AdminEventsPage)
const AdminPlayersPage = page(() => import('./pages/admin/AdminPlayersPage'), (m) => m.AdminPlayersPage)
const AdminCourtsPage = page(() => import('./pages/admin/AdminCourtsPage'), (m) => m.AdminCourtsPage)
const AdminSetupPage = page(() => import('./pages/admin/AdminSetupPage'), (m) => m.AdminSetupPage)
const AdminResultsPage = page(() => import('./pages/admin/AdminResultsPage'), (m) => m.AdminResultsPage)
const AdminClaimsPage = page(() => import('./pages/admin/AdminClaimsPage'), (m) => m.AdminClaimsPage)
const AdminNotFound = page(() => import('./pages/admin/AdminNotFound'), (m) => m.AdminNotFound)
const CourtBoardPage = page(() => import('./pages/CourtBoardPage'), (m) => m.CourtBoardPage)
const CurrentCourtsRedirect = page(() => import('./pages/CourtBoardPage'), (m) => m.CurrentCourtsRedirect)
const EventCourtsRedirect = page(() => import('./pages/CourtBoardPage'), (m) => m.EventCourtsRedirect)
const RulesPage = page(() => import('./pages/RulesPage'), (m) => m.RulesPage)
const NotFoundPage = page(() => import('./pages/NotFoundPage'), (m) => m.NotFoundPage)

function PageLoading() {
  return (
    <div className="grid min-h-screen place-items-center bg-ground">
      <LoadingState label="Loading…" />
    </div>
  )
}

/**
 * Every URL. The single-page app owns "/" (where every magic-link and OAuth return lands: the
 * redirect is the bare origin), /admin/* is guarded by AdminLayout, and anything unknown gets a
 * public "Page not found".
 */
export function AppRoutes() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="event" element={<AdminEventPage />} />
          <Route path="players" element={<AdminPlayersPage />} />
          <Route path="courts" element={<AdminCourtsPage />} />
          <Route path="setup" element={<AdminSetupPage />} />
          <Route path="results" element={<AdminResultsPage />} />
          <Route path="events" element={<AdminEventsPage />} />
          <Route path="claims" element={<AdminClaimsPage />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/courts" element={<CurrentCourtsRedirect />} />
        <Route path="/events/:id/courts" element={<CourtBoardPage />} />
        <Route path="/events/:id" element={<EventCourtsRedirect />} />
        <Route path="/" element={<App />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
