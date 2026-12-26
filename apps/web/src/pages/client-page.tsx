import { FolderPlus, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Facts, ListPanel, LoadingOrError, PageHeader, Panel, ProjectBadge, RowLink } from '@/components/page-parts'
import { ClientDialog, ProjectDialog } from '@/components/sales-dialogs'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { addedLine, formatPhone } from '@/lib/format'
import { useCompany, type Client, type Page, type ProjectRow } from '@/lib/sales'
import { useApi } from '@/lib/use-api'

export function ClientPage() {
  const { id = '' } = useParams()
  const { base } = useCompany()
  const navigate = useNavigate()
  const { data: client, error, setData } = useApi<Client>(`${base}/customers/${id}`)
  const [page, setPage] = useState(1)
  const projects = useApi<Page<ProjectRow>>(`${base}/projects?customerId=${id}&page=${page}`, { keepPrevious: true })
  const [open, setOpen] = useState<'edit' | 'project' | null>(null)
  const close = () => setOpen(null)
  const crumbs = [{ to: '/clients', label: t('clients.title') }]

  if (!client) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={t('clients.one')} crumbs={crumbs} />
        <LoadingOrError error={error} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={client.name} crumbs={crumbs}>
        <Button variant="outline" className="h-12 md:h-9" onClick={() => setOpen('edit')}>
          <Pencil /> {t('common.edit')}
        </Button>
        <Button className="h-12 md:h-9" onClick={() => setOpen('project')}>
          <FolderPlus /> {t('projects.add')}
        </Button>
      </PageHeader>
      <Panel>
        <Facts
          items={[
            [
              t('fields.phone'),
              client.phone ? (
                <a className="text-link hover:underline" dir="ltr" href={`tel:${client.phone}`}>
                  {formatPhone(client.phone)}
                </a>
              ) : null,
            ],
            [
              t('clients.email'),
              client.email ? (
                <a className="text-link hover:underline" href={`mailto:${client.email}`}>
                  {client.email}
                </a>
              ) : null,
            ],
            [t('fields.address'), [client.address, client.city].filter(Boolean).join(', ')],
            [t('fields.notes'), client.notes],
            [t('clients.added'), addedLine(client)],
          ]}
        />
      </Panel>
      <ListPanel
        title={t('clients.projects')}
        data={projects.data}
        error={projects.error}
        onPage={setPage}
        empty={t('clients.noProjects')}
        row={(project) => (
          <RowLink
            to={`/projects/${project.id}`}
            title={project.name}
            text={project.systemSizeKw ? t('common.kw', { size: project.systemSizeKw }) : null}
            right={<ProjectBadge status={project.status} />}
          />
        )}
      />
      {open === 'edit' ? (
        <ClientDialog
          client={client}
          onClose={close}
          onSaved={(saved) => {
            setData(saved)
            close()
            toast.success(t('clients.saved'))
          }}
        />
      ) : null}
      {open === 'project' ? (
        <ProjectDialog customerId={client.id} onClose={close} onSaved={(project) => navigate(`/projects/${project.id}`)} />
      ) : null}
    </div>
  )
}
