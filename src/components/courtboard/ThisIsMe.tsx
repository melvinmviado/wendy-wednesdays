import { UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { BoardMe } from '@/hooks/useBoardMe'
import type { PublicSeat } from '@/lib/publicCourtBoard'

interface ThisIsMeProps {
  /** Players matching the search. */
  matches: PublicSeat[]
  /** The visitor's earlier pick, if any. */
  picked: BoardMe | null
  /** The pick is on this board (the "Your court" banner shows it). */
  pickedOnBoard: boolean
  onPick: (me: BoardMe) => void
  onClear: () => void
}

const MAX_SHOWN = 4

/**
 * For players without an account: after a search, "This is me" pins their court on this device, so
 * the "Your court" banner and ring work like a claimed player's. Only shown when nobody is claimed.
 */
export function ThisIsMe({ matches, picked, pickedOnBoard, onPick, onClear }: ThisIsMeProps) {
  if (picked && !pickedOnBoard) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft print:hidden">
        <span>{picked.name} isn't on this board.</span>
        <Button variant="quiet" size="sm" onClick={onClear}>
          Not you? Clear
        </Button>
      </p>
    )
  }
  if (picked || matches.length === 0) return null
  return (
    <div className="flex flex-col gap-2 print:hidden">
      <p className="text-sm text-ink-soft">Is one of these you? Pin your court on this phone:</p>
      <ul className="flex flex-wrap gap-2">
        {matches.slice(0, MAX_SHOWN).map((s) => (
          <li key={s.playerId}>
            <Button onClick={() => onPick({ id: s.playerId, name: s.name })}>
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              This is me: {s.name}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
