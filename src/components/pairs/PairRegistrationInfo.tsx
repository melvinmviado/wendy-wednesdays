import {
  PAIR_NIGHT_FORMAT,
  PAIR_REGISTRATION_INTRO,
  PAIR_REGISTRATION_NOTES,
  PAIR_REGISTRATION_STEPS,
} from '@/content/pairRegistration'

/** The group-chat sign-up steps for a Fixed Pairing Night (no account or claimed player needed). */
export function PairRegistrationInfo() {
  return (
    <div className="flex flex-col gap-3 text-sm text-ink-soft">
      <p className="text-ink">{PAIR_REGISTRATION_INTRO}</p>
      <ol className="flex flex-col gap-2">
        {PAIR_REGISTRATION_STEPS.map((step, i) => (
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
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {PAIR_REGISTRATION_NOTES.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <p>{PAIR_NIGHT_FORMAT}</p>
    </div>
  )
}
