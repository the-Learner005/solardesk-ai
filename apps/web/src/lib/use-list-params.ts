import { useSearchParams } from 'react-router'

/** Search, filter and page live in the address, so "back" returns to the same list. */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const change = (next: Record<string, string>) => {
    const copy = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      if (value) copy.set(key, value)
      else copy.delete(key)
    }
    setParams(copy, { replace: true })
  }
  return {
    query: params.toString(),
    get: (key: string) => params.get(key) ?? '',
    setPage: (page: number) => change({ page: page > 1 ? String(page) : '' }),
    /** A new search or filter starts again at page 1. */
    set: (key: string, value: string) => change({ [key]: value, page: '' }),
  }
}
