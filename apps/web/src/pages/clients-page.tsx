import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ListPanel, PageHeader, RowLink, SearchBox } from '@/components/page-parts'
import { ClientDialog } from '@/components/sales-dialogs'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { formatPhone } from '@/lib/format'
import { useCompany, type ClientRow, type Page } from '@/lib/sales'
import { useApi } from '@/lib/use-api'
import { useListParams } from '@/lib/use-list-params'

export function ClientsPage() {
  const { base } = useCompany()
  const navigate = useNavigate()
  const list = useListParams()
  const { data, error } = useApi<Page<ClientRow>>(`${base}/customers?${list.query}`, { keepPrevious: true })
  const [adding, setAdding] = useState(false)
  const search = list.get('search')

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t('clients.title')} text={t('clients.text')}>
        <Button className="h-12 md:h-9" onClick={() => setAdding(true)}>
          <UserPlus /> {t('clients.add')}
        </Button>
      </PageHeader>
      <SearchBox label={t('clients.search')} value={search} onSearch={(text) => list.set('search', text)} />
      <ListPanel
        data={data}
        error={error}
        onPage={list.setPage}
        empty={search ? t('clients.notFound') : t('clients.empty')}
        row={(client) => (
          <RowLink
            to={`/clients/${client.id}`}
            title={client.name}
            text={[client.phone ? formatPhone(client.phone) : null, client.city].filter(Boolean).join(' · ')}
            right={
              <span className="text-xs text-muted-foreground">
                {t('clients.projectCount', { count: client._count.projects })}
              </span>
            }
          />
        )}
      />
      {adding ? (
        <ClientDialog onClose={() => setAdding(false)} onSaved={(client) => navigate(`/clients/${client.id}`)} />
      ) : null}
    </div>
  )
}
