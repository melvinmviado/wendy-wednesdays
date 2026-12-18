import React, { useCallback, useEffect, useRef, useState } from 'react'
import { MoreVertical, Pencil, Tag, Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import { iconButtonClass } from '@/components/ui/IconButton'

interface PlayerActionsMenuProps {
  playerName: string
  onRename: () => void
  onSetRole: () => void
  onArchive: () => void
  /** Set for an archived player: the menu then offers Restore in place of Archive. */
  onRestore?: () => void
  onDelete: () => void
  /** While an action on this player is running. */
  disabled?: boolean
}

// 44 px rows; the focus ring sits inside the row so the menu's rounded clip can't hide it.
const ITEM =
  'flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 text-left text-sm text-ink hover:bg-raised focus-visible:bg-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink'
const MENU_WIDTH = 184
const MENU_HEIGHT = 196

/** Admin-only row menu. Positioned `fixed` so the list's overflow clipping can't cut it off. */
export const PlayerActionsMenu: React.FC<PlayerActionsMenuProps> = ({ playerName, onRename, onSetRole, onArchive, onRestore, onDelete, disabled = false }) => {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = useCallback((restoreFocus: boolean) => {
    setPos(null)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  const open = () => {
    const r = triggerRef.current?.getBoundingClientRect()
    if (!r) return
    const below = r.bottom + 4
    const top = below + MENU_HEIGHT > window.innerHeight ? Math.max(8, r.top - MENU_HEIGHT - 4) : below
    setPos({ top, left: Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)) })
  }

  useEffect(() => {
    if (!pos) return
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onPointer = (e: MouseEvent) => {
      const t = e.target as Node
      if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t)) close(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close(true)
      }
    }
    const dismiss = () => close(false)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [pos, close])

  // Arrows wrap, Home/End jump, Tab leaves the menu (focus returns to the trigger first, so Tab moves on from the row).
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') {
      close(true)
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
    items[next]?.focus()
  }

  // Focus goes back to the trigger before the action, so a dialog it opens returns focus there.
  const choose = (action: () => void) => () => {
    close(true)
    action()
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`More actions for ${playerName}`}
        aria-haspopup="menu"
        aria-expanded={pos !== null}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation() // don't open the stats modal
          if (pos) close(false)
          else open()
        }}
        className={iconButtonClass('quiet')}
      >
        <MoreVertical className="h-5 w-5" aria-hidden="true" />
      </button>
      {pos && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${playerName}`}
          onKeyDown={onMenuKey}
          onClick={(e) => e.stopPropagation()}
          style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
          className="fixed z-40 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-xl"
        >
          <button role="menuitem" type="button" className={ITEM} onClick={choose(onRename)}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Rename
          </button>
          <button role="menuitem" type="button" className={ITEM} onClick={choose(onSetRole)}>
            <Tag className="h-4 w-4" aria-hidden="true" /> Set badge
          </button>
          {onRestore ? (
            <button role="menuitem" type="button" className={ITEM} onClick={choose(onRestore)}>
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" /> Restore
            </button>
          ) : (
            <button role="menuitem" type="button" className={ITEM} onClick={choose(onArchive)}>
              <Archive className="h-4 w-4" aria-hidden="true" /> Archive
            </button>
          )}
          <div role="separator" className="my-1 border-t border-line" />
          <button role="menuitem" type="button" className={`${ITEM} text-brand-hover`} onClick={choose(onDelete)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </button>
        </div>
      )}
    </>
  )
}
