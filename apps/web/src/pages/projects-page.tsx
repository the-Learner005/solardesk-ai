import { FilterChips, ListPanel, PageHeader, ProjectBadge, RowLink, SearchBox } from '@/components/page-parts'
import { t } from '@/i18n'
import { PROJECT_STATUS, useCompany, type Page, type ProjectRow } from '@/lib/sales'
import { useApi } from '@/lib/use-api'
import { useListParams } from '@/lib/use-list-params'

export function ProjectsPage() {
  const { base } = useCompany()
  const list = useListParams()
  const { data, error } = useApi<Page<ProjectRow>>(`${base}/projects?${list.query}`, { keepPrevious: true })
  const filtered = list.get('search') || list.get('status')

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t('projects.title')} text={t('projects.text')} />
      <SearchBox label={t('projects.search')} value={list.get('search')} onSearch={(text) => list.set('search', text)} />
      <FilterChips value={list.get('status')} options={PROJECT_STATUS} onChange={(status) => list.set('status', status)} />
      <ListPanel
        data={data}
        error={error}
        onPage={list.setPage}
        empty={filtered ? t('projects.notFound') : t('projects.empty')}
        row={(project) => (
          <RowLink
            to={`/projects/${project.id}`}
            title={project.name}
            text={[
              project.customer.name,
              project.customer.city,
              project.systemSizeKw ? t('common.kw', { size: project.systemSizeKw }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            right={<ProjectBadge status={project.status} />}
          />
        )}
      />
    </div>
  )
}
