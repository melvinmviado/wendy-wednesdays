import { useMemo, useState } from 'react'
import { Armchair, Search } from 'lucide-react'
import { courtBoardPath, publicBoardApi, type PublicBoardApi, type PublicSeat } from '@/lib/publicCourtBoard'
import { localDateInZone } from '@/lib/datetime'
import { useBoardMe } from '@/hooks/useBoardMe'
import { usePublicCourtBoard } from '@/hooks/usePublicCourtBoard'
import { boardAsText, boardTiming, filterView, findMine, groupBoard, publicBoardErrorMessage } from '@/utils/publicCourtView'
import { formatSessionDate, getSessionDate, SESSION_TIME_ZONE } from '@/utils/rsvpSchedule'
import { Alert } from '@/components/ui/Alert'
import { LoadingState } from '@/components/ui/LoadingState'
import { PublicTopNav } from '../PublicTopNav'
import { BoardEmptyState } from './BoardEmptyState'
import { BoardHeader } from './BoardHeader'
import { PublicCourtCard, SeatName } from './PublicCourtCard'
import { ShareTools } from './ShareTools'
import { ThisIsMe } from './ThisIsMe'
import { UpdatedLine } from './UpdatedLine'
import { YourCourtBanner } from './YourCourtBanner'

interface PublicCourtBoardProps {
  sessionDate: string
  /** The signed-in user's claimed player. Without one, a visitor's "This is me" pick is used. */
  myPlayerId: string | null
  api?: PublicBoardApi
  /** The clock (server-corrected when the page has it): decides whether this is an old run. */
  now?: Date
  /** The date is a Fixed Pairing Night, which never gets a board. */
  pairNight?: boolean
}

/** The public Court Board (mobile first): your court, the courts top to bottom, alternates, sharing. */
export function PublicCourtBoard({ sessionDate, myPlayerId, api = publicBoardApi, now = new Date(), pairNight = false }: PublicCourtBoardProps) {
  const { board, loading, error, updatedAt, live, refetch } = usePublicCourtBoard(sessionDate, api)
  const boardMe = useBoardMe()
  const [query, setQuery] = useState('')
  const view = useMemo(() => groupBoard(board?.seats ?? []), [board])
  const picked = myPlayerId ? null : boardMe.me
  const meId = myPlayerId ?? picked?.id ?? null
  const mine = findMine(view, meId)
  const filtered = useMemo(() => filterView(view, query), [view, query])
  const matchSeats = useMemo(
    () => [...view.courts.flatMap((c) => c.seats), ...view.alternates].filter((s): s is PublicSeat => !!s && filtered.matches.has(s.playerId)),
    [view, filtered],
  )
  const url = `${window.location.origin}${courtBoardPath(sessionDate)}`
  const day = formatSessionDate(sessionDate)
  const current = getSessionDate(now)
  const timing = boardTiming(sessionDate, current)
  const courts = filtered.view.courts
  const total = view.courts.length
  const stale = !!error && !!board

  return (
    <div className="min-h-screen bg-ground text-ink">
      <PublicTopNav className="print:hidden" />
      {board && mine && <YourCourtBanner mine={mine} onClear={picked ? boardMe.clear : undefined} />}

      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6 print:max-w-none print:gap-2 print:p-0">
        <BoardHeader day={day} timing={timing} tonight={current === localDateInZone(now, SESSION_TIME_ZONE)} staleSince={stale ? updatedAt : null} />

        {loading ? (
          <LoadingState label="Loading the courts…" className="justify-start" />
        ) : error && !board ? (
          <Alert tone="error" title="Couldn't load the courts." onRetry={() => void refetch()}>
            {publicBoardErrorMessage(error.code)}
          </Alert>
        ) : !board ? (
          <BoardEmptyState sessionDate={sessionDate} timing={timing} pairNight={pairNight} />
        ) : (
          <>
            <div className="relative print:hidden">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a player"
                aria-label="Find a player by name"
                className="min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 pl-9 text-base text-ink placeholder:text-muted"
              />
              <p role="status" aria-live="polite" className="sr-only">
                {query.trim() ? `${filtered.matches.size} ${filtered.matches.size === 1 ? 'player' : 'players'} found` : ''}
              </p>
            </div>
            {!myPlayerId && (
              <ThisIsMe
                matches={query.trim() ? matchSeats : []}
                picked={picked}
                pickedOnBoard={!!mine}
                onPick={(m) => {
                  boardMe.pick(m)
                  setQuery('')
                }}
                onClear={boardMe.clear}
              />
            )}

            <section aria-labelledby="courts-heading">
              <h2 id="courts-heading" className="sr-only">Courts, top to bottom</h2>
              {courts.length === 0 && query.trim() ? (
                <p className="text-sm text-ink-soft">{filtered.view.alternates.length ? 'No court has a player by that name.' : 'No player matches that name.'}</p>
              ) : total === 0 ? (
                <p className="rounded-2xl border border-line bg-surface p-4 text-ink-soft">
                  {view.alternates.length ? 'Not enough players for a full court of four.' : 'Nobody is on the courts for this run.'}
                </p>
              ) : (
                <ol className="flex flex-col gap-3 md:grid md:grid-cols-2 print:grid print:grid-cols-3 print:gap-2">
                  {courts.map((court) => (
                    <PublicCourtCard
                      key={court.position}
                      court={court}
                      edge={total > 1 && court.position === view.courts[0].position ? 'TOP' : total > 1 && court.position === view.courts[total - 1].position ? 'BOTTOM' : null}
                      mine={mine?.kind === 'court' && mine.court.position === court.position}
                      myPlayerId={meId}
                      matches={filtered.matches}
                    />
                  ))}
                </ol>
              )}
            </section>

            {filtered.view.alternates.length > 0 && (
              <section aria-labelledby="alternates-heading" className="rounded-2xl border border-dashed border-line bg-surface p-4 print:break-inside-avoid print:p-2">
                <h2 id="alternates-heading" className="mb-2 flex items-center gap-2 text-lg font-bold text-ink">
                  <Armchair className="h-5 w-5 text-muted" aria-hidden="true" /> Sitting out
                </h2>
                <ul className="grid gap-2 min-[420px]:grid-cols-2 md:grid-cols-4 print:grid-cols-4 print:gap-0.5">
                  {filtered.view.alternates.map((s) => (
                    <li key={s.playerId} className="flex min-h-11 items-center gap-2 text-ink print:min-h-0 print:text-sm">
                      <SeatName seat={s} me={s.playerId === meId} match={filtered.matches.has(s.playerId)} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <ShareTools url={url} text={boardAsText(view, `Courts, ${day}`, url)} tvHref={`${courtBoardPath(sessionDate)}?tv=1`} />
          </>
        )}
        <UpdatedLine updatedAt={updatedAt} live={live} stale={stale} />
      </main>
    </div>
  )
}
