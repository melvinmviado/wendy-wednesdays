import type { ReactNode, Ref } from 'react'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'

interface DockShellProps {
  /** Names the region ("Weekly RSVP", "Fixed Pairing Night"). */
  label: string
  children: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * The fixed bottom bar both docks share. It renders an in-flow spacer as tall as itself (plus the
 * phone's home-indicator inset), so the page's last content is never hidden behind it, and a fixed
 * bar at z-40: above the page and the sticky nav (z-30), under every modal and sheet (z-50) and the
 * toasts (z-60). While the on-screen keyboard is up it slides away and goes inert, so it never rides
 * over (Android) or behind (iOS) the keyboard.
 */
export function DockShell({ label, children, ref }: DockShellProps) {
  const keyboardOpen = useKeyboardOpen()
  return (
    <>
      <div aria-hidden="true" className="h-[calc(var(--spacing-dock)+env(safe-area-inset-bottom))]" />
      <section
        ref={ref}
        data-rsvp-dock
        aria-label={label}
        inert={keyboardOpen}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-200 motion-reduce:transition-none ${
          keyboardOpen ? 'translate-y-full' : ''
        }`}
      >
        {children}
      </section>
    </>
  )
}

/** The dock's one row: a fixed 4rem tall, centred like the page. */
export function DockRow({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex h-dock max-w-3xl items-center gap-3 px-4 sm:px-6">{children}</div>
}
