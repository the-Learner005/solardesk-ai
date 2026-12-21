import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'

interface Answer<T> {
  path: string
  data?: T
  error?: string
}

/**
 * Loads data when a screen opens, and again when the path changes. An old
 * answer that arrives late is ignored. `keepPrevious` keeps showing the last
 * list while the next page or search loads.
 */
export function useApi<T>(path: string | null, { keepPrevious = false } = {}) {
  const [answer, setAnswer] = useState<Answer<T> | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (path === null) return
    let current = true
    api<T>(path).then(
      (data) => current && setAnswer({ path, data }),
      (error: Error) => current && setAnswer({ path, error: error.message }),
    )
    return () => {
      current = false
    }
  }, [path, round])

  const isCurrent = answer?.path === path
  return {
    data: isCurrent || keepPrevious ? answer?.data : undefined,
    error: isCurrent ? (answer?.error ?? null) : null,
    reload: useCallback(() => setRound((n) => n + 1), []),
    /** Use an answer the API just gave, without asking again. */
    setData: useCallback((data: T) => path !== null && setAnswer({ path, data }), [path]),
  }
}
