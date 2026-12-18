import { PAIR_NIGHT_FORMAT, PAIR_REGISTRATION_INTRO, PAIR_REGISTRATION_NOTES, pairRegistrationSteps } from '@/content/pairRegistration'

interface PairRegistrationInfoProps {
  /** "Wed, Dec 30": names the night's poll. Without it the steps say "that night's poll". */
  nightLabel?: string | null
  /** Put the notes and the format behind "More details" (the tab, where the team list matters most). */
  compact?: boolean
}

/** The group-chat sign-up steps for a Fixed Pairing Night (no account or claimed player needed). */
export function PairRegistrationInfo({ nightLabel, compact = false }: PairRegistrationInfoProps) {
  const details = (
    <>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {PAIR_REGISTRATION_NOTES.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <p>{PAIR_NIGHT_FORMAT}</p>
    </>
  )
  return (
    <div className="flex flex-col gap-3 text-sm text-ink-soft">
      <p className="text-ink">{PAIR_REGISTRATION_INTRO}</p>
      <ol className="flex flex-col gap-2">
        {pairRegistrationSteps(nightLabel).map((step, i) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-ink"
            >
              {i + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      {compact ? (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-ink underline-offset-2 hover:underline">
            More details
          </summary>
          <div className="flex flex-col gap-3 pt-1">{details}</div>
        </details>
      ) : (
        details
      )}
    </div>
  )
}
