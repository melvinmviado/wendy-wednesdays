import { Component, type ErrorInfo, type ReactNode } from 'react'
import { buttonClass } from './ui/Button'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

/** A TV (?tv=1) usually has no mouse or keyboard: it reloads itself, at most this often. */
export const TV_RELOAD_MS = 30_000
const TV_RELOAD_KEY = 'wendy_tv_reloads'
const TV_RELOAD_WINDOW_MS = 5 * 60_000
const TV_RELOAD_MAX = 3

/** A lazy page's chunk failed to load, which after a deploy means this tab runs an old version. */
export const isChunkLoadError = (e: Error) =>
  /dynamically imported module|Importing a module script failed|Failed to fetch dynamically|ChunkLoadError/i.test(`${e.name} ${e.message}`)

/** Records a TV reload and says whether one more is allowed (no more than 3 in 5 minutes, so it can't loop). */
export function claimTvReload(now = Date.now()): boolean {
  try {
    const recent = (JSON.parse(sessionStorage.getItem(TV_RELOAD_KEY) ?? '[]') as number[]).filter((t) => now - t < TV_RELOAD_WINDOW_MS)
    if (recent.length >= TV_RELOAD_MAX) return false
    sessionStorage.setItem(TV_RELOAD_KEY, JSON.stringify([...recent, now]))
    return true
  } catch {
    return false
  }
}

const isTv = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tv') === '1'

/**
 * Last line of defence: a render error anywhere below shows a recovery screen instead of a blank
 * page: Reload, or go to the leaderboard (a plain link: this sits outside the router). On a TV it
 * reloads by itself. React only supports error boundaries as class components.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }
  private tvTimer: ReturnType<typeof setTimeout> | undefined
  private tvReloads = false

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[app] render error:', error, info.componentStack)
    if (isTv() && !this.tvTimer && claimTvReload()) {
      this.tvReloads = true
      this.tvTimer = setTimeout(() => window.location.reload(), TV_RELOAD_MS)
      this.forceUpdate()
    }
  }

  componentWillUnmount() {
    clearTimeout(this.tvTimer)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const stale = isChunkLoadError(error)
    return (
      <main className="min-h-screen bg-ground text-ink">
        <div role="alert" className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-12 sm:px-6">
          <h1 className="text-3xl font-black tracking-tight">{stale ? 'A new version is available' : 'Something went wrong'}</h1>
          <p className="text-ink-soft">
            {stale ? 'The site was updated while this page was open. Reload to get the new version.' : 'The page hit an unexpected error. Reloading usually fixes it.'}
          </p>
          {this.tvReloads && <p className="text-ink-soft">This screen reloads itself in {TV_RELOAD_MS / 1000} seconds.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.location.reload()} className={buttonClass({ variant: 'primary' })}>
              Reload
            </button>
            <a href="/" className={buttonClass({ variant: 'secondary' })}>
              Go to the leaderboard
            </a>
          </div>
        </div>
      </main>
    )
  }
}
