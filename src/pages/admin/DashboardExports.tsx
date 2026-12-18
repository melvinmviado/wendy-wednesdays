import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { fetchStandings } from '../../data/players'
import { loadAttendedScores } from '../../data/scores'
import type { ToastApi } from '../../hooks/useToasts'
import { errorMessage } from '../../utils/errorMessage'
import { localDateInZone } from '../../lib/datetime'
import { SESSION_TIME_ZONE } from '../../utils/rsvpSchedule'
import { downloadCsv, resultsCsv, standingsCsv } from './csvExport'

interface DashboardExportsProps {
  toast: ToastApi['push']
  /** Results come from the database only; standings also work in demo mode. */
  hasDatabase: boolean
}

// The export's date is Toronto's, like every other date in the app (not UTC, which is a day ahead after 7 or 8 PM)
const today = () => localDateInZone(new Date(), SESSION_TIME_ZONE)

/** "Download standings CSV" and "Download results CSV", built in the browser from the existing loaders. */
export function DashboardExports({ toast, hasDatabase }: DashboardExportsProps) {
  const [busy, setBusy] = useState<'standings' | 'results' | null>(null)

  const run = async (kind: 'standings' | 'results') => {
    setBusy(kind)
    try {
      if (kind === 'standings') downloadCsv(`wendy-wednesdays-standings-${today()}.csv`, standingsCsv(await fetchStandings()))
      else downloadCsv(`wendy-wednesdays-results-${today()}.csv`, resultsCsv(await loadAttendedScores()))
    } catch (e) {
      toast('error', `Couldn't build the ${kind} file: ${errorMessage(e, 'try again.')}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-labelledby="exports-heading" className="flex flex-col gap-2">
      <h2 id="exports-heading" className="text-lg font-bold text-ink">
        Downloads
      </h2>
      <p className="text-sm text-ink-soft">Spreadsheet files (CSV) with names and numbers only.</p>
      <div className="flex flex-wrap gap-2">
        <Button busy={busy === 'standings'} disabled={busy !== null} onClick={() => void run('standings')}>
          {busy !== 'standings' && <Download className="h-4 w-4" aria-hidden="true" />}
          Download standings CSV
        </Button>
        <Button busy={busy === 'results'} disabled={busy !== null || !hasDatabase} onClick={() => void run('results')}>
          {busy !== 'results' && <Download className="h-4 w-4" aria-hidden="true" />}
          Download results CSV
        </Button>
      </div>
      {!hasDatabase && <p className="text-sm text-muted">Results need the database: demo mode keeps none.</p>}
    </section>
  )
}
