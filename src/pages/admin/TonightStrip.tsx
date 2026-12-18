import { ChevronRight, CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Spinner } from '../../components/ui/LoadingState'
import type { StatusLine, StatusTone } from './tonightStatus'

const TONES: Record<StatusTone, { icon: LucideIcon; className: string; spoken: string }> = {
  action: { icon: CircleAlert, className: 'text-brand-hover', spoken: 'Needs action: ' },
  warn: { icon: TriangleAlert, className: 'text-warn', spoken: 'Problem: ' },
  ok: { icon: CircleCheck, className: 'text-ok', spoken: '' },
  neutral: { icon: Info, className: 'text-ink-soft', spoken: '' },
}

/** "At a glance": one linked line per status, each with its own loading and error state. */
export function TonightStrip({ lines }: { lines: StatusLine[] }) {
  return (
    <section aria-labelledby="glance-heading" className="flex flex-col gap-2">
      <h2 id="glance-heading" className="text-lg font-bold text-ink">
        At a glance
      </h2>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {lines.map((line) => {
          const tone = TONES[line.tone]
          const Icon = tone.icon
          return (
            <li key={line.id} data-testid={`glance-${line.id}`}>
              <Link to={line.to} className="flex min-h-11 items-start gap-3 px-4 py-3 transition-colors hover:bg-raised">
                {line.state === 'loading' ? (
                  <Spinner className="mt-0.5 h-5 w-5 text-muted" />
                ) : (
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.className}`} aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{line.label}</span>
                  <span className={`block font-semibold ${line.state === 'loading' ? 'text-ink-soft' : 'text-ink'}`}>
                    <span className="sr-only">{tone.spoken}</span>
                    {line.text}
                  </span>
                  {line.detail && <span className="mt-0.5 block text-sm text-ink-soft wrap-break-word">{line.detail}</span>}
                </span>
                <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
