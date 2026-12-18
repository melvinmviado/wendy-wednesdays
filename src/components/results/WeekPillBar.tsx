import { useEffect, useRef } from 'react'
import type { useTabs } from '@/components/ui/Tabs'
import { prefersReducedMotion } from '@/utils/motion'

interface WeekPillBarProps {
  weeks: number[]
  selected: number
  /** From useTabs in the parent, whose tabpanel holds the selected week. */
  tabs: Pick<ReturnType<typeof useTabs<string>>, 'listProps' | 'getTabProps'>
}

// On phones the row scrolls sideways: fade both edges so it's clear there are more weeks.
const edgeFade =
  '[mask-image:linear-gradient(to_right,transparent,#000_1rem,#000_calc(100%-1rem),transparent)] sm:[mask-image:none]'

/** Horizontally scrolling week tabs (arrow keys move between weeks). The selected pill is kept in view. */
export function WeekPillBar({ weeks, selected, tabs }: WeekPillBarProps) {
  const pills = useRef(new Map<number, HTMLButtonElement>())

  useEffect(() => {
    // block: 'nearest' keeps the page from scrolling vertically
    pills.current.get(selected)?.scrollIntoView?.({
      inline: 'center',
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }, [selected])

  return (
    <div
      {...tabs.listProps}
      aria-label="Select week"
      className={`flex gap-2 overflow-x-auto overscroll-x-contain pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:thin] ${edgeFade}`}
    >
      {weeks.map((weekNumber) => {
        const tab = tabs.getTabProps(String(weekNumber))
        return (
          <button
            key={weekNumber}
            {...tab}
            ref={(el) => {
              if (el) pills.current.set(weekNumber, el)
              else pills.current.delete(weekNumber)
            }}
            className={`shrink-0 min-h-11 px-4 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
              tab['aria-selected']
                ? 'bg-brand text-brand-ink border-brand'
                : 'bg-surface text-ink-soft border-line hover:text-ink hover:bg-raised'
            }`}
          >
            Week {weekNumber}
          </button>
        )
      })}
    </div>
  )
}
