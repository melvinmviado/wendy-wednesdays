import { useEffect } from 'react'

/** Sets document.title while mounted (or while `title` is set) and restores the previous title afterwards. */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}
