// How players register for a Fixed Pairing Night. The organizers run sign-up through the group chat
// poll, not this site, so this copy is what the "Register a team" buttons and the Fixed Pairing tab show.

export const PAIR_REGISTRATION_TITLE = 'How to register a team'

export const PAIR_REGISTRATION_INTRO =
  "Teams register in the group chat, not on this site. You don't need an account or to claim your name here."

/**
 * In order: what one team does to get in. Each Fixed Pairing Night has its own poll, so with a night
 * ("Wed, Dec 30") the first step names it; without one it says "that night's poll".
 */
export function pairRegistrationSteps(nightLabel?: string | null): string[] {
  const poll = nightLabel ? `the poll for ${nightLabel}` : "that night's poll"
  return [
    `Pick a partner. Then only one of you votes in ${poll} in the group chat.`,
    "Once you've voted, comment in the group chat with both players' names to confirm your partnership.",
  ]
}

export const PAIR_REGISTRATION_NOTES = [
  "No partner? Let us know in the group chat and we'll help pair you up.",
  'Spots go first come, first served.',
  'Every player needs a card on file with CourtReserve before playing.',
  'Confirmed teams show up on the Fixed Pairing tab once an organizer adds them.',
] as const

export const PAIR_NIGHT_FORMAT =
  'Partners stay together all night. Winning teams move up a court and losing teams move down. Results do not count toward the season leaderboard.'

/** The team list with no teams yet: open, or registration already closed. */
export const PAIR_TEAMS_EMPTY = 'No teams yet. Teams are added by the organizers from the group chat.'
export const PAIR_TEAMS_EMPTY_CLOSED = 'No teams were added for this night.'
