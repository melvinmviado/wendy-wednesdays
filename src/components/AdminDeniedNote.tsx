import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

interface AdminDeniedNoteProps {
  isSignedIn: boolean
  onSignIn: () => void
}

/**
 * AdminLayout sends non-admins home with `state: { adminDenied: true }`. This says why, once: the
 * router state is cleared right away, so a refresh or Back doesn't show it again.
 */
export function AdminDeniedNote({ isSignedIn, onSignIn }: AdminDeniedNoteProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const denied = (location.state as { adminDenied?: boolean } | null)?.adminDenied === true
  const [shown, setShown] = useState(denied)

  useEffect(() => {
    if (!denied) return
    setShown(true)
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: null })
  }, [denied, navigate, location.pathname, location.search, location.hash])

  if (!shown) return null
  return (
    <div className="relative">
      <Alert tone="warning" title="That page is for admins." className="pr-14">
        {isSignedIn ? (
          'This account has no admin access. Sign in with an admin account to open it.'
        ) : (
          <div className="flex flex-col items-start gap-2">
            <span>Sign in with an admin account.</span>
            <Button
              variant="primary"
              onClick={() => {
                setShown(false)
                onSignIn()
              }}
            >
              Sign in
            </Button>
          </div>
        )}
      </Alert>
      <IconButton label="Dismiss" icon={X} className="absolute right-1 top-1" onClick={() => setShown(false)} />
    </div>
  )
}
