import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { buildEmptyCourt } from '@/utils/weeklyEntry'
import { SlotCell } from './SlotCell'

const empty = buildEmptyCourt(3, 6).slots[0]
const filled = { ...empty, playerId: 'p1', playerName: 'Ana' }
const base = { place: 1 as const, courtNumber: 3, isTargeted: false, isPicked: false, isNext: false }

describe('SlotCell', () => {
  it('is a real button named with the player, court, place and points; Remove is a sibling', async () => {
    const onTap = vi.fn()
    const onRemove = vi.fn()
    render(<SlotCell {...base} slot={filled} onTap={onTap} onRemove={onRemove} />)

    const slot = screen.getByRole('button', { name: `Ana, Court 3, 1st place team, ${filled.points} points` })
    expect(slot.tagName).toBe('BUTTON')
    expect(slot).toHaveAttribute('aria-pressed', 'false')
    const remove = screen.getByRole('button', { name: 'Remove Ana from Court 3' })
    expect(slot.contains(remove)).toBe(false)

    await userEvent.click(remove)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onTap).not.toHaveBeenCalled()
    await userEvent.click(slot)
    expect(onTap).toHaveBeenCalledTimes(1)
  })

  it('aria-pressed means picked; an empty slot says so, with its state, and has no Remove', () => {
    const { rerender } = render(<SlotCell {...base} slot={filled} isPicked onTap={() => {}} onRemove={() => {}} />)
    expect(screen.getByRole('button', { name: /^Ana/ })).toHaveAttribute('aria-pressed', 'true')

    rerender(<SlotCell {...base} slot={empty} isTargeted onTap={() => {}} onRemove={() => {}} />)
    const slot = screen.getByRole('button', { name: /^Empty slot, Court 3, 1st place team, \d+ points?, selected for the next player$/ })
    expect(slot).not.toHaveAttribute('aria-pressed')
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull()
  })
})
