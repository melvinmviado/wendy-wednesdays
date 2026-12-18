import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PlayerScore } from '../../types/leaderboard'

vi.mock('../../data/players', () => ({
  getPlayerScoreCount: vi.fn(async () => ({ ok: true, data: 3 })),
}))

import { RenamePlayerModal } from './RenamePlayerModal'
import { DeletePlayerDialog } from './DeletePlayerDialog'
import { ArchivePlayerDialog } from './ArchivePlayerDialog'
import { AddPlayerForm } from './AddPlayerForm'
import { PlayerActionsMenu } from './PlayerActionsMenu'
import { SetRoleModal } from './SetRoleModal'
import { RoleBadges } from '../RoleBadge'

const ann: PlayerScore = { id: '1', name: 'Ann', weeksPlayed: 3, totalPoints: 60 }
const bob: PlayerScore = { id: '2', name: 'Bob', weeksPlayed: 1, totalPoints: 10 }

describe('RenamePlayerModal', () => {
  it('shows a validation error for a duplicate and does not submit', async () => {
    const onSubmit = vi.fn()
    render(<RenamePlayerModal player={ann} activePlayers={[ann, bob]} onSubmit={onSubmit} onClose={() => {}} />)
    const input = screen.getByLabelText('Name')
    await userEvent.clear(input)
    await userEvent.type(input, 'bob{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(/already exists/)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits the trimmed name on Enter and closes on success', async () => {
    const onSubmit = vi.fn(async (name: string) => ({ ok: true as const, data: { ...ann, name } }))
    const onClose = vi.fn()
    render(<RenamePlayerModal player={ann} activePlayers={[ann, bob]} onSubmit={onSubmit} onClose={onClose} />)
    const input = screen.getByLabelText('Name')
    await userEvent.clear(input)
    await userEvent.type(input, '  Anna {Enter}')
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onSubmit).toHaveBeenCalledWith('Anna')
  })

  it('keeps the modal open and shows the server error on failure', async () => {
    const onSubmit = vi.fn(async () => ({
      ok: false as const,
      error: { code: 'DUPLICATE_NAME' as const, message: 'Another active player already has that name.' },
    }))
    const onClose = vi.fn()
    render(<RenamePlayerModal player={ann} activePlayers={[ann]} onSubmit={onSubmit} onClose={onClose} />)
    const input = screen.getByLabelText('Name')
    await userEvent.clear(input)
    await userEvent.type(input, 'Anna{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent(/already has that name/)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on Escape', async () => {
    const onClose = vi.fn()
    render(<RenamePlayerModal player={ann} activePlayers={[ann]} onSubmit={vi.fn()} onClose={onClose} />)
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
})

describe('DeletePlayerDialog', () => {
  it('lists what goes with the player, and accepts the name in any case once typed', async () => {
    const onConfirm = vi.fn(async () => ({ ok: true as const }))
    const onArchiveInstead = vi.fn()
    const onClose = vi.fn()
    render(<DeletePlayerDialog player={ann} onConfirm={onConfirm} onArchiveInstead={onArchiveInstead} onClose={onClose} />)

    expect(await screen.findByText(/3 recorded weeks/)).toBeInTheDocument()
    for (const what of [/their RSVPs/, /seats on court boards/, /Fixed Pairing team/, /name claims and the link to their account/, /their badge/]) {
      expect(screen.getByText(what)).toBeInTheDocument()
    }
    const del = screen.getByRole('button', { name: /delete permanently/i })
    expect(del).toBeDisabled()
    const input = screen.getByLabelText(/type/i)
    expect(input).toHaveAttribute('autocapitalize', 'none')
    expect(input).toHaveAttribute('autocorrect', 'off')

    await userEvent.type(input, 'an')
    expect(del).toBeDisabled()
    await userEvent.type(input, 'n ') // "ann " : case and surrounding spaces don't matter
    expect(del).toBeEnabled()
    await userEvent.click(screen.getByRole('button', { name: /archive instead/i }))
    expect(onArchiveInstead).toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()

    await userEvent.click(del)
    expect(onConfirm).toHaveBeenCalledOnce()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('stays open and shows the error inline when the delete fails', async () => {
    let answer!: (r: { ok: false; error: { message: string } }) => void
    const onConfirm = vi.fn(() => new Promise<{ ok: false; error: { message: string } }>((resolve) => (answer = resolve)))
    const onClose = vi.fn()
    render(<DeletePlayerDialog player={ann} onConfirm={onConfirm} onClose={onClose} />)
    await userEvent.type(screen.getByLabelText(/type/i), 'Ann')
    await userEvent.click(screen.getByRole('button', { name: /delete permanently/i }))
    expect(screen.getByRole('button', { name: /delete permanently/i })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    answer({ ok: false, error: { message: 'You do not have permission to change players.' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have permission')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('ignores a backdrop click (it holds typed input)', async () => {
    const onClose = vi.fn()
    render(<DeletePlayerDialog player={ann} onConfirm={vi.fn()} onClose={onClose} />)
    await userEvent.click(screen.getByRole('dialog').parentElement!)
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('ArchivePlayerDialog', () => {
  it('stays open with the error inline when the archive fails, and closes once it works', async () => {
    const onClose = vi.fn()
    const onConfirm = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { message: 'Network down' } })
      .mockResolvedValueOnce({ ok: true })
    render(<ArchivePlayerDialog player={ann} onConfirm={onConfirm} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})

describe('PlayerActionsMenu', () => {
  it('opens a menu, runs the chosen action, and closes on Escape', async () => {
    const onRename = vi.fn()
    render(<PlayerActionsMenu playerName="Ann" onRename={onRename} onSetRole={() => {}} onArchive={() => {}} onDelete={() => {}} />)
    const trigger = screen.getByRole('button', { name: 'More actions for Ann' })
    await userEvent.click(trigger)
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent?.trim())).toEqual(['Rename', 'Set badge', 'Archive', 'Delete'])

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('menuitem', { name: /rename/i }))
    expect(onRename).toHaveBeenCalled()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus() // so a dialog opened from the menu returns focus here
  })

  it('Home and End jump, Tab closes the menu', async () => {
    render(<PlayerActionsMenu playerName="Ann" onRename={() => {}} onSetRole={() => {}} onArchive={() => {}} onDelete={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Ann' }))
    await userEvent.keyboard('{End}')
    expect(screen.getByRole('menuitem', { name: /delete/i })).toHaveFocus()
    await userEvent.keyboard('{Home}')
    expect(screen.getByRole('menuitem', { name: /rename/i })).toHaveFocus()
    await userEvent.tab()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})

describe('PlayerActionsMenu for an archived player', () => {
  it('offers Restore instead of Archive, and keeps Delete below a divider', async () => {
    const onRestore = vi.fn()
    render(<PlayerActionsMenu playerName="Bo" onRename={() => {}} onSetRole={() => {}} onArchive={() => {}} onRestore={onRestore} onDelete={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Bo' }))
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent?.trim())).toEqual(['Rename', 'Set badge', 'Restore', 'Delete'])
    const menu = screen.getByRole('menu')
    expect(menu.querySelector('[role="separator"]')?.nextElementSibling).toHaveTextContent('Delete')
    await userEvent.click(screen.getByRole('menuitem', { name: /restore/i }))
    expect(onRestore).toHaveBeenCalled()
  })
})

describe('SetRoleModal', () => {
  const player = { id: 'p1', name: 'Ann', weeksPlayed: 0, totalPoints: 0, role: null }
  const base = { player, exists: true, saving: false, error: null, onClose: () => {} }

  it('disables Save until the role changes, then saves the pick', async () => {
    const onSave = vi.fn().mockResolvedValue(true)
    const onClose = vi.fn()
    render(<SetRoleModal {...base} onSave={onSave} onClose={onClose} />)
    expect(screen.getByRole('dialog', { name: 'Badge for Ann' })).toBeInTheDocument()
    expect(screen.getByText(/Admin access isn't set here/)).toBeInTheDocument()
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: 'Organizer' }))
    await userEvent.click(save)
    expect(onSave).toHaveBeenCalledWith('organizer')
    expect(onClose).toHaveBeenCalled()
  })

  it('keeps the modal open and shows the error when saving fails', async () => {
    const onClose = vi.fn()
    render(<SetRoleModal {...base} error="Only admins can assign player roles" onSave={async () => false} onClose={onClose} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Only admins can assign player roles')
    await userEvent.click(screen.getByRole('radio', { name: 'Developer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes itself if the player no longer exists', () => {
    const onClose = vi.fn()
    render(<SetRoleModal {...base} exists={false} onSave={async () => true} onClose={onClose} />)
    expect(onClose).toHaveBeenCalled()
  })
})

describe('AddPlayerForm', () => {
  const jordan: PlayerScore = { id: '7', name: 'Jordan Hayes', weeksPlayed: 4, totalPoints: 30, archivedAt: '2026-11-01T00:00:00Z' }
  const setup = () => {
    const onAdd = vi.fn(async (name: string) => ({ ok: true as const, data: { id: 'n', name, weeksPlayed: 0, totalPoints: 0 } }))
    const onRestore = vi.fn(async () => true)
    render(<AddPlayerForm onAdd={onAdd} activePlayers={[ann, bob]} archivedPlayers={[jordan]} onRestore={onRestore} />)
    return { onAdd, onRestore, input: screen.getByLabelText('Player name') }
  }

  it('checks the name like Rename before sending it', async () => {
    const { onAdd, input } = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    await userEvent.type(input, ' BOB {Enter}')
    expect(screen.getByText(/already exists/)).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(input, 'x')
    expect(screen.queryByText(/already exists/)).not.toBeInTheDocument() // cleared while editing
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('offers to restore an archived namesake, or add anyway', async () => {
    const { onAdd, onRestore, input } = setup()
    await userEvent.type(input, 'jordan   hayes{Enter}')
    expect(screen.getByText('Jordan Hayes is archived. Restore them?')).toBeInTheDocument()
    expect(onAdd).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Restore Jordan Hayes' }))
    expect(onRestore).toHaveBeenCalledWith(jordan)
    await waitFor(() => expect(input).toHaveValue(''))

    await userEvent.type(input, 'Jordan Hayes{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Add anyway' }))
    expect(onAdd).toHaveBeenCalledWith('Jordan Hayes')
  })

  it('says when several archived players share the name (RV-S-04)', async () => {
    const twin: PlayerScore = { ...jordan, id: '8', totalPoints: 4, weeksPlayed: 1 }
    render(<AddPlayerForm onAdd={vi.fn()} activePlayers={[]} archivedPlayers={[jordan, twin]} onRestore={vi.fn(async () => true)} />)
    await userEvent.type(screen.getByLabelText('Player name'), 'Jordan Hayes{Enter}')
    expect(screen.getByText(/2 archived players have this name\. This one has 30 points over 4 weeks/)).toBeInTheDocument()
  })

  it('warns once before adding when the archived list could not be checked (RV-S-04)', async () => {
    const onAdd = vi.fn(async (name: string) => ({ ok: true as const, data: { id: 'n', name, weeksPlayed: 0, totalPoints: 0 } }))
    render(<AddPlayerForm onAdd={onAdd} activePlayers={[]} archivedPlayers={[]} onRestore={vi.fn(async () => true)} archivedUnknown />)
    await userEvent.type(screen.getByLabelText('Player name'), 'Cy Young{Enter}')
    expect(screen.getByText(/Couldn't check the archived players/)).toBeInTheDocument()
    expect(onAdd).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(onAdd).toHaveBeenCalledWith('Cy Young')
  })

  it('collapses spaces in a new name', async () => {
    const { onAdd, input } = setup()
    await userEvent.type(input, '  Cy   Young {Enter}')
    expect(onAdd).toHaveBeenCalledWith('Cy Young')
  })
})

describe('RoleBadges', () => {
  it('announces the role and renders nothing when empty', () => {
    const { container, rerender } = render(<RoleBadges roles={[]} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<RoleBadges roles={['developer']} />)
    expect(screen.getByText('Badge:')).toHaveClass('sr-only')
    expect(container).toHaveTextContent('Badge: Developer')
    rerender(<RoleBadges roles={['developer', 'organizer']} />)
    expect(container).toHaveTextContent('Badge: DeveloperBadge: Organizer')
  })
})
