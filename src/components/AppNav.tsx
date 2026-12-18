import { Link } from 'react-router'
import { LogIn } from 'lucide-react'
import { UserMenu } from '@/components/auth/UserMenu'
import { WebsiteLogo } from '@/components/WebsiteLogo'
import { btnBrand, btnQuiet } from '@/components/appStyles'

interface AppNavProps {
  isConfigured: boolean
  isSignedIn: boolean
  onOpenAuth: () => void
  onProfile: () => void
  onAdminDashboard: () => void
  onSignOut: () => void
}

/** The sticky top bar: logo, a "Demo data" chip in demo mode, the rules link and the account menu. */
export function AppNav({ isConfigured, isSignedIn, onOpenAuth, onProfile, onAdminDashboard, onSignOut }: AppNavProps) {
  return (
    <nav aria-label="Site" className="w-full border-b border-line bg-ground sticky top-0 z-30">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 text-sm">
        <Link to="/" className="flex items-center gap-3 min-w-0 rounded-lg">
          <WebsiteLogo size="sm" alt="" />
          <span className="font-bold text-ink hidden sm:inline">Wendy Wednesdays</span>
          <span className="sr-only sm:hidden">Wendy Wednesdays home</span>
        </Link>
        {!isConfigured && (
          <span className="mr-auto shrink-0 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-soft">Demo data</span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <Link to="/rules" className={btnQuiet}>
            Rules
          </Link>
          {isSignedIn ? (
            <UserMenu onProfile={onProfile} onAdminDashboard={onAdminDashboard} onSignOut={onSignOut} />
          ) : (
            <button onClick={onOpenAuth} className={btnBrand}>
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}
