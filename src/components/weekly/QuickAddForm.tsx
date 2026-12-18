import { useId } from 'react'
import { Plus, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import type { WeeklyEntry } from '@/hooks/useWeeklyEntry'

type QuickAddProps = Pick<WeeklyEntry, 'newPlayerName' | 'setNewPlayerName' | 'handleQuickAddPlayer' | 'quickAdding' | 'quickAddStatus'>

/** Create a player and seat them at once. The result shows right under the field. */
export function QuickAddForm({ newPlayerName, setNewPlayerName, handleQuickAddPlayer, quickAdding, quickAddStatus }: QuickAddProps) {
  const statusId = useId()
  const isError = quickAddStatus?.kind === 'error'
  return (
    <form onSubmit={(e) => void handleQuickAddPlayer(e)} className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <UserPlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="text"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder="Quick add player..."
            aria-label="Quick add player to roster"
            aria-describedby={quickAddStatus ? statusId : undefined}
            aria-invalid={isError || undefined}
            enterKeyHint="done"
            className={`${inputClass} pl-10`}
          />
        </div>
        <Button type="submit" variant="primary" busy={quickAdding} disabled={!newPlayerName.trim()} className="shrink-0">
          {!quickAdding && <Plus className="h-4 w-4" aria-hidden="true" />}
          {quickAdding ? 'Adding…' : 'Add'}
        </Button>
      </div>
      {/* Always mounted so the result is announced */}
      <p id={statusId} aria-live="polite" className={`text-sm ${isError ? 'font-medium text-brand-hover' : 'text-ok'}`}>
        {quickAddStatus?.text}
      </p>
    </form>
  )
}
