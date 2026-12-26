import { useState, type ReactNode } from 'react'
import { ListPanel, SearchBox } from '@/components/page-parts'
import { t } from '@/i18n'
import type { Page } from '@/lib/sales'
import { useApi } from '@/lib/use-api'

/** Search a list and tap one record. */
export function RecordPicker<T extends { id: string }>({
  path,
  filter,
  label,
  empty,
  row,
  onPick,
}: {
  path: string
  filter?: Record<string, string>
  label: string
  empty: string
  row: (item: T) => ReactNode
  onPick: (item: T) => void
}) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ ...filter, page: String(page), ...(search ? { search } : {}) })
  const { data, error } = useApi<Page<T>>(`${path}?${query}`, { keepPrevious: true })
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SearchBox
        label={label}
        value={search}
        onSearch={(text) => {
          setSearch(text)
          setPage(1)
        }}
      />
      <ListPanel
        data={data}
        error={error}
        empty={search ? t('common.nothingFound') : empty}
        onPage={setPage}
        row={(item) => (
          <button
            type="button"
            onClick={() => onPick(item)}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2.5 outline-none hover:bg-muted/60 focus-visible:bg-muted"
          >
            {row(item)}
          </button>
        )}
      />
    </div>
  )
}
