import { useEffect, useRef } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { WebsiteLogo } from '../../components/WebsiteLogo'
import { Toasts } from '../../components/admin/Toasts'
import { LoadingState } from '../../components/ui/LoadingState'
import { useAuth } from '../../context/AuthContext'
import { useClaimQueue } from '../../hooks/useClaimQueue'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useIsAdmin } from '../../hooks/useIsAdmin'
import { useToasts } from '../../hooks/useToasts'
import { AdminNav } from './AdminNav'
import type { AdminContext } from './adminContext'
import { adminSectionFor, adminTitleFor } from './adminTasks'

export const NOT_FOUND_TITLE = 'Page not found'
export const adminDocumentTitle = (title: string) => `${title} · Admin · Wendy Wednesdays`

/**
 * Shared frame for every /admin page and the single admin guard.
 * While auth is loading nothing admin-shaped renders; non-admins and signed-out users go home
 * (with `state.adminDenied` and the path they asked for, for the home page to explain).
 */
export function AdminLayout() {
  const { isAdmin, isLoading } = useIsAdmin()
  const { pathname, hash } = useLocation()
  const { isConfigured } = useAuth()
  const toasts = useToasts()
  // false until the role check passes, so nothing is fetched for a non-admin
  const claimQueue = useClaimQueue(isAdmin && isConfigured)
  const title = adminTitleFor(pathname) ?? NOT_FOUND_TITLE
  const ready = !isLoading && isAdmin
  useDocumentTitle(ready ? adminDocumentTitle(title) : null)

  // On navigation (not the first load), move focus to the new page's h1 so screen readers hear it.
  // A link to a section (#claims-heading) focuses that section instead.
  const h1Ref = useRef<HTMLHeadingElement>(null)
  const shownPath = useRef<string | null>(null)
  useEffect(() => {
    if (!ready) return
    if (shownPath.current !== null && shownPath.current !== pathname && !hash) h1Ref.current?.focus()
    shownPath.current = pathname
  }, [ready, pathname, hash])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ground text-ink-soft">
        <LoadingState label="Checking access…" />
      </div>
    )
  }
  if (!isAdmin) return <Navigate to="/" replace state={{ adminDenied: true, from: pathname }} />

  return (
    <div className="min-h-screen bg-ground text-ink">
      <header data-admin-header className="sticky top-0 z-30 w-full border-b border-line bg-ground">
        <AdminNav current={adminSectionFor(pathname)} />
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-5 sm:px-6 sm:py-10">
        <div className="flex items-center gap-3">
          <span className="hidden sm:block">
            <WebsiteLogo size="md" />
          </span>
          <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-black text-ink outline-none sm:text-2xl">
            {title}
          </h1>
        </div>
        <Outlet context={{ toasts, claimQueue } satisfies AdminContext} />
      </main>
      <Toasts toasts={toasts.toasts} onDismiss={toasts.dismiss} placement="top" />
    </div>
  )
}
