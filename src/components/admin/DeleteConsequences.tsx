import React from 'react'

interface DeleteConsequencesProps {
  /** Recorded weeks, or null while counting. */
  weeks: number | null
  countFailed: boolean
}

/**
 * What deleting a player takes with it. The list follows the `on delete cascade` foreign keys to
 * players in supabase/migrations: weekly_scores, rsvps, court_assignments, pair_team_members (and
 * the team, by trigger), player_claim_requests and player_roles, plus players.user_id itself.
 */
export const DeleteConsequences: React.FC<DeleteConsequencesProps> = ({ weeks, countFailed }) => {
  const results =
    weeks === null
      ? countFailed
        ? "any recorded results (we couldn't count them)"
        : 'their recorded results (counting…)'
      : weeks === 0
        ? 'their recorded results (they have none)'
        : `${weeks} recorded ${weeks === 1 ? 'week' : 'weeks'} of results. Other players' points stay, but past weekly results and teams change`

  return (
    <div className="space-y-1.5" aria-live="polite">
      <p className="font-semibold">This can't be undone. Deleting also removes:</p>
      <ul className="list-disc space-y-1 pl-5 text-ink-soft">
        <li>{results}</li>
        <li>their RSVPs</li>
        <li>their seats on court boards, published ones included</li>
        <li>their Fixed Pairing team: their partner loses the spot too</li>
        <li>their name claims and the link to their account</li>
        <li>their badge</li>
      </ul>
    </div>
  )
}
