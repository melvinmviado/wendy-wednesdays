import React from 'react'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import { CourtsPanel } from './CourtsPanel'
import { RosterPanel } from './RosterPanel'
import { SaveBar } from './SaveBar'

// Single-screen weekly entry: courts on top (left when the container is wide), roster/bench below
// (right), and a sticky save bar within thumb reach. Layout follows this container, not the
// viewport: the admin <main> is only about 624px wide on a laptop.
export const EntryBoard: React.FC<{ w: WeeklyEntry; rosterSize: number }> = ({ w, rosterSize }) => (
  <div className="@container flex flex-col gap-6">
    <div className="grid grid-cols-1 gap-6 @3xl:grid-cols-[minmax(0,1fr)_20rem] @3xl:items-start">
      <CourtsPanel w={w} />
      <div className="@3xl:sticky @3xl:top-[calc(var(--spacing-admin-header)+0.5rem)]">
        <RosterPanel w={w} rosterSize={rosterSize} />
      </div>
    </div>
    <SaveBar w={w} />
  </div>
)
