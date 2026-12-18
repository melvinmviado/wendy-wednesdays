// How players register for a Fixed Pairing Night. The organizers run sign-up through the group chat
// poll, not this site, so this copy is what the "Register a team" buttons and the Fixed Pairing tab show.

export const PAIR_REGISTRATION_TITLE = 'How to register a team'

export const PAIR_REGISTRATION_INTRO =
  "Teams register in the group chat, not on this site. You don't need an account or to claim your name here."

/** In order: what one team does to get in. */
export const PAIR_REGISTRATION_STEPS = [
  'Choose a partner.',
  "Only one player per team votes in this week's poll in the group chat.",
  "Once you've voted, comment in the group chat with both players' names to confirm your partnership.",
] as const

export const PAIR_REGISTRATION_NOTES = [
  "No partner? Let us know in the group chat and we'll help pair you up.",
  'Spots go first come, first served.',
  'Every player needs a card on file with CourtReserve before playing.',
  'Confirmed teams show up on the Fixed Pairing tab once an organizer adds them.',
] as const

export const PAIR_NIGHT_FORMAT =
  'Partners stay together all night. Winning teams move up a court and losing teams move down. Results do not count toward the season leaderboard.'
