import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { initialPlayers } from './data/leaderboardData'
import { usePlayers } from './hooks/usePlayers'
import { ADMIN_ROUTES } from './pages/admin/adminRoutes'
import { latestWeekOf, useAttendedScores, useRankMovement } from './hooks/useRankMovement'
import { AppNav } from './components/AppNav'
import { AdminDeniedNote } from './components/AdminDeniedNote'
import { HomeTabs } from './components/HomeTabs'
import { AuthModal } from './components/auth/AuthModal'
import { ProfileDialog } from './components/auth/ProfileDialog'
import { LeaderboardView } from './components/leaderboard/LeaderboardView'
import { WeeklyResultsScreen } from './components/results/WeeklyResultsScreen'
import { LoadingState } from './components/ui/LoadingState'
import { useAuth } from './context/AuthContext'
import { useIsAdmin } from './hooks/useIsAdmin'
import { useToasts } from './hooks/useToasts'
import { useDocumentTitle } from './hooks/useDocumentTitle'
import { Toasts } from './components/admin/Toasts'
import { RsvpDock } from './components/rsvp/RsvpDock'
import { FixedPairingView } from './components/pairs/FixedPairingView'
import { useHomeTabs, type HomeView } from './hooks/useHomeTabs'
import { usePairNights } from './hooks/usePairNights'
import { clearClaimIntent } from './utils/claimIntent'

const TITLES: Record<HomeView, string> = {
  leaderboard: 'Leaderboard',
  'weekly-results': 'Results',
  'fixed-pairs': 'Fixed Pairing',
}
// Leaderboard and Results keep their data across tab switches; the pairs tab polls, so it unmounts.
const KEEP_MOUNTED: HomeView[] = ['leaderboard', 'weekly-results']

export default function App() {
  const { signOut, isConfigured, isSignedIn, returnError, user } = useAuth()
  // Same test as ClaimSection: these users get the claim box instead of the sign-in prompt
  const canClaim = isConfigured && isSignedIn && !!user && !user.is_anonymous
  const { isAdmin } = useIsAdmin()
  const navigate = useNavigate()

  const pairNights = usePairNights()
  const home = useHomeTabs(pairNights)
  const pairNightDates = useMemo(
    () => (pairNights.loading ? null : pairNights.nights.filter((n) => n.format === 'fixed_pairs').map((n) => n.sessionDate)),
    [pairNights.loading, pairNights.nights],
  )
  const { players, setPlayers, loadingDb, loaded, dbError, refresh } = usePlayers(isConfigured)
  const scores = useAttendedScores()
  const movement = useRankMovement(players, scores)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const toasts = useToasts()
  const openAuth = () => setIsAuthModalOpen(true)
  const openPairs = pairNights.visibleNights.length > 0 ? () => home.open('fixed-pairs') : undefined

  const week = home.resultsWeek
  useDocumentTitle(`${home.view === 'weekly-results' && week ? `Week ${week} results` : TITLES[home.view]} · Wendy Wednesdays`)

  // A failed magic-link / Google return (expired link, denied consent) reopens the dialog with the reason.
  useEffect(() => {
    if (returnError) setIsAuthModalOpen(true)
  }, [returnError])

  const resetDemoData = () => {
    setPlayers(initialPlayers)
    localStorage.setItem('wendy_leaderboard_players', JSON.stringify(initialPlayers))
  }

  const signOutHome = () => {
    clearClaimIntent() // the next person on this device mustn't inherit "claim X"
    signOut()
    home.select('leaderboard')
  }

  const panels: Record<HomeView, () => ReactNode> = {
    leaderboard: () => (
      <LeaderboardView
        players={players}
        movement={movement}
        loading={loadingDb}
        loaded={loaded}
        error={dbError}
        isAdmin={isAdmin}
        isConfigured={isConfigured}
        canClaim={canClaim}
        latestWeek={latestWeekOf(scores)}
        onRefresh={() => void refresh()}
        onResetDemo={resetDemoData}
        onRecordWeek={() => navigate(ADMIN_ROUTES.results)}
        onOpenWeek={(w) => home.open('weekly-results', { week: w })}
        onSignIn={openAuth}
        holidayBreak={home.holidayBreak}
        onOpenPairs={openPairs}
      />
    ),
    'weekly-results': () => <WeeklyResultsScreen isAdmin={isAdmin} initialWeek={week} onWeekChange={home.showWeek} />,
    'fixed-pairs': () =>
      home.pairsPending ? (
        <LoadingState label="Loading Fixed Pairing Nights…" boxed />
      ) : (
        <FixedPairingView
          nights={pairNights.visibleNights}
          now={pairNights.now}
          players={players}
          onSignIn={openAuth}
          onOpenLeaderboard={() => home.open('leaderboard')}
          toast={toasts}
        />
      ),
  }

  return (
    <div className="min-h-screen bg-ground text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:text-ink"
      >
        Skip to content
      </a>
      <AppNav
        isConfigured={isConfigured}
        isSignedIn={isSignedIn}
        onOpenAuth={openAuth}
        onProfile={() => setIsProfileOpen(true)}
        onAdminDashboard={() => navigate(ADMIN_ROUTES.dashboard)}
        onSignOut={signOutHome}
      />

      <main id="main" tabIndex={-1} className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-12 flex flex-col gap-4 sm:gap-8 outline-none">
        <AdminDeniedNote isSignedIn={isSignedIn} onSignIn={openAuth} />
        <HomeTabs
          tabs={home.tabs}
          view={home.view}
          onSelect={home.select}
          focusToken={home.focusToken}
          panels={panels}
          keepMounted={KEEP_MOUNTED}
        />
      </main>

      <footer className="max-w-3xl mx-auto px-4 sm:px-6 py-6 text-sm text-muted">
        <p className="border-t border-line pt-6">Wendy Wednesdays · weekly doubles pickleball</p>
      </footer>

      <Toasts toasts={toasts.toasts} onDismiss={toasts.dismiss} />
      <RsvpDock
        players={players}
        toast={toasts}
        pairNightDates={pairNightDates}
        onOpenPairs={home.view !== 'fixed-pairs' ? openPairs : undefined}
      />

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      {isProfileOpen && <ProfileDialog onClose={() => setIsProfileOpen(false)} onSignOut={signOutHome} />}
    </div>
  )
}
