import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CONFIRM_FAILED, ConfirmDialog } from './ConfirmDialog'
import { useConfirm, type ConfirmOptions } from './useConfirm'
import { buttonVariants } from './Button'

function Controlled({ onConfirm }: { onConfirm: (close: () => void) => unknown }) {
  const [open, setOpen] = useState(true)
  return (
    <ConfirmDialog
      open={open}
      title="Delete Ada?"
      body="This can't be undone."
      confirmLabel="Delete"
      tone="danger"
      onConfirm={() => onConfirm(() => setOpen(false))}
      onCancel={() => setOpen(false)}
    />
  )
}

describe('ConfirmDialog', () => {
  it('is a labelled dialog with a danger-styled confirm', () => {
    render(<Controlled onConfirm={() => {}} />)
    expect(screen.getByRole('dialog', { name: 'Delete Ada?' })).toHaveTextContent("This can't be undone.")
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain(buttonVariants.danger)
  })

  it('shows a busy confirm while the async action runs, then the caller closes it', async () => {
    const user = userEvent.setup()
    let finish!: () => void
    render(<Controlled onConfirm={(close) => new Promise<void>((r) => (finish = () => { close(); r() }))} />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    finish()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('stays open with a generic error when the action returns false', async () => {
    const user = userEvent.setup()
    render(<Controlled onConfirm={async () => false} />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(CONFIRM_FAILED)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
  })

  it('stays open with the thrown message when the action throws', async () => {
    const user = userEvent.setup()
    render(<Controlled onConfirm={async () => { throw new Error('Network is down.') }} />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network is down.')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('Cancel and Escape call onCancel', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(<ConfirmDialog open title="Sure?" onConfirm={() => {}} onCancel={onCancel} />)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(2)
  })
})

function Asker({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (ok: boolean) => void }) {
  const { confirm, dialog } = useConfirm()
  return (
    <>
      <button onClick={async () => onAnswer(await confirm(options))}>Ask</button>
      {dialog}
    </>
  )
}

describe('useConfirm', () => {
  it('resolves true on confirm and closes', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    render(<Asker options={{ title: 'Reset courts?', confirmLabel: 'Reset', tone: 'danger' }} onAnswer={onAnswer} />)
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(screen.getByRole('dialog', { name: 'Reset courts?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(true))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('resolves false on cancel and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    render(<Asker options={{ title: 'Reset courts?' }} onAnswer={onAnswer} />)
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(false))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus()
  })

  it('with an action, stays open on failure and resolves true only after it succeeds', async () => {
    const user = userEvent.setup()
    const onAnswer = vi.fn()
    const action = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(undefined)
    render(<Asker options={{ title: 'Unpublish?', confirmLabel: 'Unpublish', tone: 'danger', action }} onAnswer={onAnswer} />)
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    await user.click(screen.getByRole('button', { name: 'Unpublish' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(CONFIRM_FAILED)
    expect(onAnswer).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Unpublish' }))
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(true))
    expect(action).toHaveBeenCalledTimes(2)
  })
})
