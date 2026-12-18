// All Rules & FAQ copy lives here so wording can change without touching layout.
// A `null` constant means "not confirmed yet": the page leaves that detail out until it is filled in.

export const RULES_TITLE = 'Rules & FAQ'
export const RULES_INTRO =
  'Everything you need for a Wednesday night: how courts move, how points work, when to RSVP, and what to bring.'

/** People to contact for drops and questions. */
export const CONTACTS = ['Jacob Garcia', 'Jasper Viado'] as const
const contactNames = CONTACTS.join(' or ')

// ---- Details still to confirm (null = hidden from the page) ----

/** 24 hours before the Wednesday 8:00pm start (rsvp_cutoff_at() / utils/rsvpSchedule.ts). */
export const RSVP_CUTOFF_TIME: string | null = '8:00pm'
/** TODO: confirm the court a first-time guest starts on, e.g. 'Court 3'. */
export const NEW_GUEST_START_COURT: string | null = null
/** TODO: add the street address of Pickleplex Oshawa. */
export const VENUE_STREET_ADDRESS: string | null = null

// ---- Fixed facts ----

export const VENUE_NAME = 'Pickleplex Oshawa, Ontario'
export const VENUE_MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Pickleplex+Oshawa+Ontario'
// TODO(run times, known gap): three times disagree. This copy says 6-10 PM, the app's built-in
// schedule (rsvpSchedule.ts / the rsvp_* SQL) runs 8-10 PM with the cutoff 24 h before an 8 PM
// start, and the admin "Next Wednesday" quick-fill uses 7-9 PM. Left as is on purpose until the
// organizers confirm the real start (docs/ui-audit/batches/DECISIONS.md #1).
export const PLAY_TIME = 'Wednesdays, 6:00pm to 10:00pm'

export type RulesIconKey = 'courts' | 'points' | 'rsvp' | 'guests' | 'pairs' | 'gym' | 'games'

export interface TimelineStep {
  when: string
  what: string
}

export type RulesBlock =
  | { kind: 'text'; text: string }
  | { kind: 'bullets'; items: string[]; heading?: string; ordered?: boolean }
  | { kind: 'timeline'; steps: TimelineStep[] }
  | { kind: 'location'; name: string; address: string | null; mapsUrl: string }

export interface RulesSectionContent {
  id: string
  title: string
  shortTitle: string // label in the "On this page" list
  icon: RulesIconKey
  blocks: RulesBlock[]
}

export const RULES_SECTIONS: RulesSectionContent[] = [
  {
    id: 'court-movement',
    title: 'How Up-and-Down Court Movement Works',
    shortTitle: 'Court movement',
    icon: 'courts',
    blocks: [
      {
        kind: 'bullets',
        items: [
          'Starting courts are seeded by the current standings.',
          'Winners move up one court and split partners.',
          'Losers move down one court and split partners.',
          'Winners on the top court stay on the top court. Losers on the bottom court stay on the bottom court.',
        ],
      },
      {
        kind: 'text',
        text: "Court numbers: the starting-courts board shows the gym's own court numbers (the top court might be Court 10). Weekly results count from the top instead, so Court 1 in the results is always that night's top court.",
      },
    ],
  },
  {
    id: 'points',
    title: 'How Weekly Points & Standings Are Calculated',
    shortTitle: 'Points & standings',
    icon: 'points',
    blocks: [
      {
        kind: 'bullets',
        items: [
          'Points are based on where your team places on your court. Both partners get the team\'s points.',
          'The losing team on the bottom court receives 1 point.',
          'Every placement above that gains 1 more point. For example, the winners on the bottom court receive 2 points, the losers one court up receive 3 points, and so on up to the top court.',
          'Total points across the 8-week season decide the season champion.',
        ],
      },
    ],
  },
  {
    id: 'rsvp',
    title: 'RSVP Deadlines, Waitlists & Drops',
    shortTitle: 'RSVPs & waitlist',
    icon: 'rsvp',
    blocks: [
      {
        kind: 'timeline',
        steps: [
          { when: 'After the Wednesday event', what: 'RSVPs open for the following week.' },
          {
            when: RSVP_CUTOFF_TIME ? `Tuesday, ${RSVP_CUTOFF_TIME}` : 'Tuesday',
            what: 'RSVP cutoff.',
          },
          {
            when: 'After the cutoff',
            what: "The organizer posts the starting courts. Open them from Courts in the Who's playing bar, or at /courts.",
          },
          {
            when: 'Can\'t make it after the cutoff?',
            what: `Contact ${contactNames} right away, even on Wednesday, so your spot can be offered to the waitlist.`,
          },
        ],
      },
      {
        kind: 'bullets',
        heading: 'Waitlist',
        items: ['When a player cancels, the next player on the waitlist is automatically added to the RSVP list.'],
      },
    ],
  },
  {
    id: 'guests',
    title: 'How New Guests & Missed Weeks Work',
    shortTitle: 'Guests & missed weeks',
    icon: 'guests',
    blocks: [
      {
        kind: 'bullets',
        items: [
          'Missing a week does not disqualify anyone.',
          NEW_GUEST_START_COURT
            ? `First-time guests start their first night on ${NEW_GUEST_START_COURT}.`
            : null,
          'New guests join the roster when RSVPs close, so they appear on the public leaderboard with 0 points before their first night. Their points count from that night on.',
        ].filter((item): item is string => item !== null),
      },
    ],
  },
  {
    id: 'fixed-pairing',
    title: 'Fixed Pairing Nights & Holiday Breaks',
    shortTitle: 'Fixed Pairing Nights',
    icon: 'pairs',
    blocks: [
      {
        kind: 'text',
        text: 'Some Wednesdays, like the holiday break, are Fixed Pairing Nights: you sign up with a partner and play the whole night together as a team of two.',
      },
      {
        kind: 'bullets',
        items: [
          "Teams register in the group chat, not on this site: only one player per team votes in that week's poll, then comments with both players' names to confirm the partnership. You don't need an account or a claimed name.",
          "No partner? Say so in the group chat and the organizers will help pair you up. Spots go first come, first served.",
          'Every player needs a card on file with CourtReserve before playing.',
          'Partners stay together all night. Winning teams move up a court and losing teams move down.',
          'Confirmed teams are listed on the Fixed Pairing tab of the home page, which appears while a Fixed Pairing Night is coming up.',
          'There are no individual RSVPs and no waitlist on these nights. Once every team spot is taken, the night is full.',
          'Fixed Pairing Nights award no season points. The standings stay as they are and pick up again when regular play resumes.',
          `Need to change or drop your team? Contact ${contactNames}.`,
        ],
      },
    ],
  },
  {
    id: 'gym',
    title: 'Gym Logistics & Etiquette',
    shortTitle: 'Gym & etiquette',
    icon: 'gym',
    blocks: [
      { kind: 'location', name: VENUE_NAME, address: VENUE_STREET_ADDRESS, mapsUrl: VENUE_MAPS_URL },
      {
        kind: 'bullets',
        items: [
          PLAY_TIME,
          'Bring your paddle. Please help supply balls.',
          "Rotate in cleanly when games finish: move promptly to your next court, and don't linger on a finished court.",
        ],
      },
    ],
  },
  {
    id: 'games',
    title: 'Games',
    shortTitle: 'Games',
    icon: 'games',
    blocks: [
      {
        kind: 'bullets',
        items: [
          'Games are played with traditional scoring to 11.',
          'Once at least one court has finished, all remaining courts switch to rally scoring.',
          'At that point players may switch to their preferred side.',
        ],
      },
    ],
  },
]

export const RULES_CONTACT = {
  title: 'Questions?',
  text: `Contact ${contactNames}.`,
}
