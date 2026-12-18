import { useCallback, useState } from 'react'

/** Where "This is me" on the court board is kept, on this device only. */
export const BOARD_ME_KEY = 'wendy_board_me'

export interface BoardMe {
  id: string
  name: string
}

export function readBoardMe(): BoardMe | null {
  try {
    const raw = localStorage.getItem(BOARD_ME_KEY)
    const v: unknown = raw ? JSON.parse(raw) : null
    if (v && typeof v === 'object' && typeof (v as BoardMe).id === 'string' && typeof (v as BoardMe).name === 'string') return v as BoardMe
  } catch {
    // unreadable or blocked storage: nobody is picked
  }
  return null
}

/**
 * The player a visitor said they are on the court board ("This is me"), for the many players with
 * no account. Used only when there is no claimed player. Ids are already public on the board.
 */
export function useBoardMe() {
  const [me, setMe] = useState<BoardMe | null>(readBoardMe)
  const pick = useCallback((next: BoardMe) => {
    try {
      localStorage.setItem(BOARD_ME_KEY, JSON.stringify(next))
    } catch {
      // storage blocked: still remember it for this visit
    }
    setMe(next)
  }, [])
  const clear = useCallback(() => {
    try {
      localStorage.removeItem(BOARD_ME_KEY)
    } catch {
      // nothing to do
    }
    setMe(null)
  }, [])
  return { me, pick, clear }
}
