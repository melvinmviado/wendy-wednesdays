import { useEffect, useState, type ReactNode } from 'react'
import { useTabs, type TabItem } from '@/components/ui/Tabs'
import type { HomeView } from '@/hooks/useHomeTabs'

interface HomeTabsProps {
  tabs: readonly TabItem<HomeView>[]
  view: HomeView
  onSelect: (view: HomeView) => void
  /** Bumped by a programmatic switch: focus moves to the new panel's heading. */
  focusToken: number
  panels: Record<HomeView, () => ReactNode>
  /** Panels that stay mounted (hidden) once visited, so coming back doesn't reload them. */
  keepMounted: readonly HomeView[]
}

const ID_BASE = 'home'
const tabClass = (selected: boolean) =>
  `flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition-colors cursor-pointer sm:px-3 ${
    selected ? 'bg-brand text-brand-ink' : 'text-ink-soft hover:text-ink'
  }`

/** Focuses the panel's first heading (made focusable for this), or the panel itself. */
function focusPanel(view: HomeView) {
  const panel = document.getElementById(`${ID_BASE}-panel-${view}`)
  if (!panel) return
  const heading = panel.querySelector<HTMLElement>('h1, h2')
  const target = heading ?? panel
  if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
  target.scrollIntoView?.({ block: 'start' })
}

/** The home page tabs (B0 tabs pattern) with one tabpanel per tab; visited panels in `keepMounted` stay mounted. */
export function HomeTabs({ tabs, view, onSelect, focusToken, panels, keepMounted }: HomeTabsProps) {
  const { listProps, getTabProps } = useTabs({ values: tabs.map((t) => t.value), value: view, onChange: onSelect, idBase: ID_BASE })
  const [visited, setVisited] = useState<ReadonlySet<HomeView>>(() => new Set([view]))

  useEffect(() => {
    setVisited((prev) => (prev.has(view) ? prev : new Set([...prev, view])))
  }, [view])

  useEffect(() => {
    if (focusToken > 0) focusPanel(view)
    // Only a new request moves focus, not every view change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusToken])

  const isMounted = (value: HomeView) => value === view || (keepMounted.includes(value) && visited.has(value))

  return (
    <>
      <div {...listProps} aria-label="Home sections" className="flex w-full max-w-md rounded-xl border border-line bg-surface p-1">
        {tabs.map(({ value, label, icon: Icon }) => {
          // aria-controls only points at a panel that is in the page (RV-P-09)
          const { 'aria-controls': controls, ...tab } = getTabProps(value)
          return (
            <button key={value} {...tab} aria-controls={isMounted(value) ? controls : undefined} className={tabClass(tab['aria-selected'])}>
              {/* Icons only from sm up, so the bar looks the same with two tabs or three */}
              {Icon && <Icon className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />}
              <span>{label}</span>
            </button>
          )
        })}
      </div>
      {tabs.map(({ value }) => {
        if (!isMounted(value)) return null
        const current = value === view
        return (
          <div
            key={value}
            id={`${ID_BASE}-panel-${value}`}
            role="tabpanel"
            aria-labelledby={`${ID_BASE}-tab-${value}`}
            tabIndex={-1}
            hidden={!current}
            className="outline-none"
          >
            {panels[value]()}
          </div>
        )
      })}
    </>
  )
}
