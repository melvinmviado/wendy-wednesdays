import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tabs, useTabs } from './Tabs'

type V = 'one' | 'two' | 'three'
const items = [
  { value: 'one' as const, label: 'One' },
  { value: 'two' as const, label: 'Two' },
  { value: 'three' as const, label: 'Three' },
]

function Harness({ start = 'one' as V }) {
  const [value, setValue] = useState<V>(start)
  return (
    <Tabs label="Sections" items={items} value={value} onChange={setValue}>
      <p>Panel {value}</p>
    </Tabs>
  )
}

describe('Tabs', () => {
  it('wires tablist, tabs and the panel together', () => {
    render(<Harness />)
    const list = screen.getByRole('tablist', { name: 'Sections' })
    const tabs = screen.getAllByRole('tab')
    expect(list).toContainElement(tabs[0])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false')
    const panel = screen.getByRole('tabpanel')
    expect(tabs[0]).toHaveAttribute('aria-controls', panel.id)
    expect(panel).toHaveAttribute('aria-labelledby', tabs[0].id)
    expect(panel).toHaveAccessibleName('One')
    expect(panel).toHaveTextContent('Panel one')
  })

  it('uses a roving tabIndex: only the selected tab is in the Tab order', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button>before</button>
        <Harness start="two" />
      </>,
    )
    expect(screen.getAllByRole('tab').map((t) => t.tabIndex)).toEqual([-1, 0, -1])
    await user.click(screen.getByRole('button', { name: 'before' }))
    await user.tab()
    expect(screen.getByRole('tab', { name: 'Two' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('tabpanel')).toHaveFocus()
  })

  it('ArrowRight / ArrowLeft move focus and selection, wrapping at the ends', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('tab', { name: 'One' }))
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Two' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel two')
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'One' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel three')
  })

  it('Home and End jump to the first and last tab', async () => {
    const user = userEvent.setup()
    render(<Harness start="two" />)
    await user.click(screen.getByRole('tab', { name: 'Two' }))
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Home}')
    expect(screen.getByRole('tab', { name: 'One' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel one')
  })

  it('clicking a tab selects it', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('tab', { name: 'Three' }))
    expect(screen.getByRole('tab', { name: 'Three' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel three')
  })

  it('useTabs copes with no tabs yet (e.g. results still loading) instead of throwing', () => {
    const { result } = renderHook(() => useTabs({ values: [], value: '', onChange: () => undefined, idBase: 'empty' }))
    expect(result.current.panelProps.id).toBe('empty-panel-')
  })
})
