import { Armchair, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { MyPlace } from '@/utils/publicCourtView'

const names = (list: string[]) =>
  list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`

interface YourCourtBannerProps {
  mine: NonNullable<MyPlace>
  /** Set when the visitor picked themselves with "This is me": offers "Not you? Clear". */
  onClear?: () => void
}

/** Pinned under the nav: where you start tonight. */
export function YourCourtBanner({ mine, onClear }: YourCourtBannerProps) {
  const open = mine.kind === 'court' ? mine.court.seats.filter((s) => !s).length : 0
  const clear = onClear && (
    <Button variant="quiet" size="sm" onClick={onClear} className="shrink-0">
      Not you? Clear
    </Button>
  )
  return (
    <section aria-labelledby="your-court-heading" className="sticky top-14 z-20 border-b-2 border-brand bg-surface print:hidden">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
        {mine.kind === 'court' ? (
          <>
            <MapPin className="h-6 w-6 shrink-0 text-brand-hover" aria-hidden="true" />
            <div className="flex flex-col">
              <h2 id="your-court-heading" className="text-xs font-bold uppercase tracking-wide text-ink-soft">Your court</h2>
              <p className="text-5xl font-black leading-none tabular-nums text-ink">
                <span className="sr-only">Court </span>
                {mine.court.number}
              </p>
            </div>
            <p className="min-w-0 flex-1 text-sm text-ink-soft">
              {mine.partners.length > 0 ? (
                <>
                  On court with <span className="font-semibold text-ink">{names(mine.partners.map((s) => s.name))}</span>
                </>
              ) : (
                'Nobody else is on your court yet.'
              )}
              {open > 0 && ` · ${open} open ${open === 1 ? 'seat' : 'seats'}`}
            </p>
            {clear}
          </>
        ) : (
          <>
            <Armchair className="h-6 w-6 shrink-0 text-brand-hover" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 id="your-court-heading" className="text-lg font-black text-ink">You're sitting out</h2>
              <p className="text-sm text-ink-soft">You start sitting out. Stay close: you're listed under Sitting out below.</p>
            </div>
            {clear}
          </>
        )}
      </div>
    </section>
  )
}
