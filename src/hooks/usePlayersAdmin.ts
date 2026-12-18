import { useCallback, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { createPlayer } from '../data/players'
import type { PlayerScore, Result } from '../types/leaderboard'
import { usePlayerAdmin } from './usePlayerAdmin'
import { useSetPlayerRole } from './useSetPlayerRole'
import { usePlayers } from './usePlayers'
import type { ToastApi } from './useToasts'

const byName = (a: PlayerScore, b: PlayerScore) => a.name.localeCompare(b.name)

/**
 * Everything the admin Players page needs: the roster, rename / archive / restore / delete
 * (usePlayerAdmin), adding a player, and the search + "show archived" view of the list.
 */
export function usePlayersAdmin(toast: Pick<ToastApi, 'push'>) {
  const { isConfigured } = useAuth()
  const { players, setPlayers, loadingDb, dbError, refresh } = usePlayers(isConfigured)
  const admin = usePlayerAdmin({ enabled: true, players, setPlayers, toast, refresh })
  const [query, setQuery] = useState('')
  const { loadArchived } = admin
  // Roster (and the profile dialog, which reads from it) plus archived rows, so every view agrees.
  const refetchAll = useCallback(() => {
    refresh()
    void loadArchived()
  }, [refresh, loadArchived])
  const roles = useSetPlayerRole({ toast, onChanged: refetchAll })

  const add = useCallback(
    async (name: string): Promise<Result<PlayerScore>> => {
      const res = await createPlayer(name)
      if (res.ok) {
        setPlayers((list) => [res.data, ...list])
        toast.push('success', `${res.data.name} added.`)
        refresh()
      }
      return res
    },
    [setPlayers, toast, refresh],
  )

  const { archived } = admin
  // Both lists filtered by the search, A-Z. Archived matches are counted even while hidden, for the hint.
  const { activeRows, archivedRows } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filter = (list: PlayerScore[]) => [...(q ? list.filter((p) => p.name.toLowerCase().includes(q)) : list)].sort(byName)
    return { activeRows: filter(players), archivedRows: filter(archived) }
  }, [players, archived, query])

  return {
    admin,
    roles,
    activeRows,
    archivedRows,
    activeCount: players.length,
    archivedCount: archived.length,
    loading: loadingDb,
    error: dbError,
    retry: refresh,
    add,
    query,
    setQuery,
  }
}

export type PlayersAdmin = ReturnType<typeof usePlayersAdmin>
