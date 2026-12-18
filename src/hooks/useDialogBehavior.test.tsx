import { describe, expect, it, vi } from 'vitest'
import { useRef, useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useDialogBehavior } from './useDialogBehavior'
import { ModalShell } from '@/components/admin/ModalShell'

/** A menu whose item unmounts in the same render that opens the dialog, like PlayerActionsMenu. */
function MenuHarness({ withFallback }: { withFallback: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useDialogBehavior(dialogOpen, panelRef, () => setDialogOpen(false), withFallback ? { returnFocusRef: triggerRef } : {})
  return (
    <>
      <button ref={triggerRef} onClick={() => setMenuOpen(true)}>Actions</button>
      {menuOpen && (
        <button onClick={() => { setMenuOpen(false); setDialogOpen(true) }}>Rename</button>
      )}
      {dialogOpen && (
        <div ref={panelRef} role="dialog" aria-label="Rename" tabIndex={-1}>
          <button onClick={() => setDialogOpen(false)}>Done</button>
        </div>
      )}
    </>
  )
}

describe('useDialogBehavior', () => {
  it('falls back to returnFocusRef when the element that opened it is gone', async () => {
    const user = userEvent.setup()
    render(<MenuHarness withFallback />)
    await user.click(screen.getByRole('button', { name: 'Actions' }))
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    expect(screen.getByRole('dialog')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: 'Actions' })).toHaveFocus()
  })

  it('without a fallback, focus is not sent anywhere unexpected (existing callers unchanged)', async () => {
    const user = userEvent.setup()
    render(<MenuHarness withFallback={false} />)
    await user.click(screen.getByRole('button', { name: 'Actions' }))
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: 'Actions' })).not.toHaveFocus()
  })

  it('still prefers the element that had focus when it is connected', async () => {
    const user = userEvent.setup()
    function Simple() {
      const [open, setOpen] = useState(false)
      const other = useRef<HTMLButtonElement>(null)
      const panelRef = useRef<HTMLDivElement>(null)
      useDialogBehavior(open, panelRef, () => setOpen(false), { returnFocusRef: other })
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <button ref={other}>Other</button>
          {open && <div ref={panelRef} tabIndex={-1} role="dialog" aria-label="D"><button onClick={() => setOpen(false)}>Done</button></div>}
        </>
      )
    }
    render(<Simple />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })
})

describe('ModalShell backdrop', () => {
  const backdropOf = () => screen.getByRole('dialog').parentElement as HTMLElement

  it('closes on a press that starts and ends on the backdrop', () => {
    const onClose = vi.fn()
    render(<ModalShell title="T" onClose={onClose}>body</ModalShell>)
    const backdrop = backdropOf()
    fireEvent.mouseDown(backdrop)
    fireEvent.mouseUp(backdrop)
    fireEvent.click(backdrop)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores a drag that started inside the panel and ended on the backdrop', () => {
    const onClose = vi.fn()
    render(<ModalShell title="T" onClose={onClose}><p>body</p></ModalShell>)
    fireEvent.mouseDown(screen.getByText('body'))
    fireEvent.mouseUp(backdropOf())
    fireEvent.click(backdropOf())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closeOnBackdrop={false} keeps it open; it is labelled by its title', () => {
    const onClose = vi.fn()
    render(<ModalShell title="Rename Ada" onClose={onClose} closeOnBackdrop={false}>body</ModalShell>)
    expect(screen.getByRole('dialog', { name: 'Rename Ada' })).toBeInTheDocument()
    fireEvent.click(backdropOf())
    expect(onClose).not.toHaveBeenCalled()
  })
})
