import { Alert } from '@/components/ui/Alert'
import type { BoardIssues, RsvpMismatch } from '@/utils/courtBoardModel'

/**
 * Above the board: a player on it twice (an error: it blocks publishing), short courts, and RSVP
 * changes since the board was made (warnings: worth a look, publishing still allowed).
 */
export function BoardWarnings({ issues, mismatch }: { issues: BoardIssues; mismatch: RsvpMismatch }) {
  const { leftList, notSeated } = mismatch
  return (
    <>
      {issues.duplicates.length > 0 && (
        <Alert tone="error">
          <ul className="flex flex-col gap-1 text-ink">
            {issues.duplicates.map((p) => (
              <li key={p.id} className="font-semibold">{p.name} is on the board twice. Publishing is blocked until they are in one place.</li>
            ))}
          </ul>
        </Alert>
      )}
      {issues.shortCourts.length > 0 && (
        <Alert tone="warning">
          <ul className="flex flex-col gap-1 text-ink">
            {issues.shortCourts.map((c) => (
              <li key={c.number}>Court {c.number} has {c.count} {c.count === 1 ? 'player' : 'players'}, not 4.</li>
            ))}
          </ul>
        </Alert>
      )}
      {(leftList.length > 0 || notSeated.length > 0) && (
        <section aria-labelledby="rsvp-changes-heading">
          <Alert tone="warning" title={<span id="rsvp-changes-heading">The RSVP list changed after this board was made</span>}>
            <div className="flex flex-col gap-1">
              {leftList.length > 0 && <p className="text-ink">No longer confirmed, still on the board: {leftList.join(', ')}.</p>}
              {notSeated.length > 0 && <p className="text-ink">Confirmed, not on the board: {notSeated.join(', ')}.</p>}
              <p>Fix it by hand (move someone to sitting out, or fill a seat), or Regenerate. Guests join the roster when you regenerate.</p>
            </div>
          </Alert>
        </section>
      )}
    </>
  )
}
