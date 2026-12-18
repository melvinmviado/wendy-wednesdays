import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { demoPairNight } from '@/data/pairNightsDemo'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'
import type { PairNight } from '@/types/pairs'
import { WeeklyEntryScreen } from '../WeeklyEntryScreen'

const handleSaveWeek = vi.fn(async () => {})

// Only the save path matters here: a stub entry state and a board that is just the save button.
vi.mock('@/hooks/useWeeklyEntry', () => ({
  useWeeklyEntry: () => ({
    selectedWeek: 5,
    selectWeek: () => {},
    recordedWeeks: new Map(),
    recordedFailed: false,
    canSaveDate: false,
    saveResult: null,
    setSaveResult: () => {},
    legacyPlacedCount: 0,
    draftOffer: null,
    staleWeek: null,
    errorMsg: null,
    announcement: '',
    isDirty: false,
    handleSaveWeek,
  }),
}))
vi.mock('./EntryBoard', () => ({
  EntryBoard: ({ w }: { w: WeeklyEntry }) => <button onClick={() => void w.handleSaveWeek()}>Save week</button>,
}))

const renderScreen = (breakNights?: PairNight[]) =>
  render(
    <MemoryRouter>
      <WeeklyEntryScreen roster={[]} onBackToLeaderboard={() => {}} onLeaderboardUpdated={() => {}} onAddNewPlayerToRoster={() => {}} breakNights={breakNights} />
    </MemoryRouter>,
  )

describe('saving a week during a break', () => {
  it('saves at once when no no-points night is near', () => {
    handleSaveWeek.mockClear()
    renderScreen()
    fireEvent.click(screen.getByRole('button', { name: 'Save week' }))
    expect(handleSaveWeek).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks first during a break: "Don\'t save" saves nothing, confirming saves once', () => {
    handleSaveWeek.mockClear()
    renderScreen([{ ...demoPairNight('2026-12-23', 12), teamCount: 0 }])
    fireEvent.click(screen.getByRole('button', { name: 'Save week' }))
    const dialog = screen.getByRole('dialog', { name: 'Save Week 5 during the break?' })
    expect(dialog).toHaveTextContent(/Dec 23 is a Fixed Pairing Night and awards no season points/)
    fireEvent.click(screen.getByRole('button', { name: "Don't save" }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(handleSaveWeek).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Save week' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save Week 5' }))
    expect(handleSaveWeek).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
