import { useId, type KeyboardEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

const safe = (s: string) => s.replace(/[^\w-]/g, '-')

interface UseTabsOptions<T extends string> {
  values: readonly T[]
  value: T
  onChange: (value: T) => void
  /** Prefix for the tab and panel ids. Defaults to a generated one. */
  idBase?: string
}

/**
 * The WAI-ARIA tabs pattern (automatic activation) for a controlled value: ids, aria-controls /
 * aria-labelledby, a roving tabIndex, and ArrowLeft / ArrowRight / Home / End on the tablist.
 * Use it directly when the tablist and the panel sit apart in the layout; otherwise use <Tabs>.
 */
export function useTabs<T extends string>({ values, value, onChange, idBase }: UseTabsOptions<T>) {
  const autoId = useId()
  const base = safe(idBase ?? autoId)
  const tabId = (v: T) => `${base}-tab-${safe(v)}`
  const panelId = (v: T) => `${base}-panel-${safe(v)}`
  // If the selected value isn't listed (a tab just vanished), keep the first tab reachable.
  // With no tabs at all (e.g. results still loading) fall back to the value itself, never undefined.
  const current = values.includes(value) ? value : (values[0] ?? value)

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const n = values.length
    if (n === 0) return
    const i = Math.max(0, values.indexOf(current))
    const next =
      e.key === 'ArrowRight' ? (i + 1) % n
      : e.key === 'ArrowLeft' ? (i - 1 + n) % n
      : e.key === 'Home' ? 0
      : e.key === 'End' ? n - 1
      : null
    if (next === null) return
    e.preventDefault()
    const v = values[next]
    if (v !== value) onChange(v)
    document.getElementById(tabId(v))?.focus()
  }

  return {
    listProps: { role: 'tablist' as const, onKeyDown },
    getTabProps: (v: T) => ({
      id: tabId(v),
      role: 'tab' as const,
      type: 'button' as const,
      'aria-selected': v === current,
      'aria-controls': panelId(v),
      tabIndex: v === current ? 0 : -1,
      onClick: () => {
        if (v !== value) onChange(v)
      },
    }),
    panelProps: { id: panelId(current), role: 'tabpanel' as const, 'aria-labelledby': tabId(current), tabIndex: 0 },
  }
}

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
  icon?: LucideIcon
}

export interface TabsProps<T extends string> {
  /** Names the tablist (aria-label), e.g. "Sections". */
  label: string
  items: readonly TabItem<T>[]
  value: T
  onChange: (value: T) => void
  /** The selected tab's content, rendered inside the tabpanel. */
  children: ReactNode
  idBase?: string
  className?: string
  listClassName?: string
  panelClassName?: string
}

const tabClass = (selected: boolean) =>
  `flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition-colors cursor-pointer sm:px-3 ${
    selected ? 'bg-brand text-brand-ink' : 'text-ink-soft hover:text-ink'
  }`

/** Controlled tabs: a segmented tablist and one tabpanel holding `children`. */
export function Tabs<T extends string>({ label, items, value, onChange, children, idBase, className, listClassName, panelClassName }: TabsProps<T>) {
  const { listProps, getTabProps, panelProps } = useTabs({ values: items.map((i) => i.value), value, onChange, idBase })
  return (
    <div className={className}>
      <div {...listProps} aria-label={label} className={listClassName ?? 'flex w-full max-w-md rounded-xl border border-line bg-surface p-1'}>
        {items.map(({ value: v, label: text, icon: Icon }) => {
          const tab = getTabProps(v)
          return (
            <button key={v} {...tab} className={tabClass(tab['aria-selected'])}>
              {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
              <span>{text}</span>
            </button>
          )
        })}
      </div>
      <div {...panelProps} className={panelClassName}>
        {children}
      </div>
    </div>
  )
}
