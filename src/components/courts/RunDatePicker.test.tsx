import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useSearchParams } from 'react-router'
import { parseRunDate } from '@/utils/runDates'
import { RunDatePicker } from './RunDatePicker'

const COMING = '2026-12-23'

/** The page's own wiring: ?date= decides the run, else the coming one. */
function Harness({ tonight = null }: { tonight?: string | null }) {
  const [params] = useSearchParams()
  const raw = params.get('date')
  const sessionDate = parseRunDate(raw) ?? COMING
  const location = useLocation()
  return (
    <>
      <RunDatePicker sessionDate={sessionDate} comingRun={COMING} tonight={tonight} ignored={raw !== null && !parseRunDate(raw) ? raw : null} />
      <output data-testid="search">{location.search}</output>
    </>
  )
}

const renderAt = (url: string, tonight?: string | null) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Harness tonight={tonight} />
    </MemoryRouter>,
  )

describe('RunDatePicker', () => {
  it('steps to the previous and next run through ?date=, and back to the coming run', async () => {
    const user = userEvent.setup()
    renderAt('/admin/courts')
    expect(screen.getByRole('combobox', { name: 'Run' })).toHaveValue(COMING)
    await user.click(screen.getByRole('button', { name: 'Previous run' }))
    expect(screen.getByTestId('search')).toHaveTextContent('?date=2026-12-16')
    await user.click(screen.getByRole('button', { name: 'Previous run' }))
    expect(screen.getByTestId('search')).toHaveTextContent('?date=2026-12-09')
    await user.click(screen.getByRole('button', { name: 'Back to the coming run' }))
    expect(screen.getByTestId('search')).toBeEmptyDOMElement()
    await user.click(screen.getByRole('button', { name: 'Next run' }))
    expect(screen.getByTestId('search')).toHaveTextContent('?date=2026-12-30')
  })

  it('picks a Wednesday from the list', async () => {
    const user = userEvent.setup()
    renderAt('/admin/courts')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Run' }), '2026-11-25')
    expect(screen.getByTestId('search')).toHaveTextContent('?date=2026-11-25')
  })

  it("offers tonight's run after the page rolled over", async () => {
    const user = userEvent.setup()
    renderAt('/admin/courts', '2026-12-16')
    await user.click(screen.getByRole('button', { name: "Tonight's run (Wed, Dec 16)" }))
    expect(screen.getByTestId('search')).toHaveTextContent('?date=2026-12-16')
    expect(screen.queryByRole('button', { name: /Tonight's run/ })).not.toBeInTheDocument()
  })

  it('says when ?date= was not a Wednesday', () => {
    renderAt('/admin/courts?date=2026-12-24')
    expect(screen.getByText('"2026-12-24" isn\'t a Wednesday, so this is the coming run.')).toBeInTheDocument()
  })
})
