import { FilePlus2, Pencil } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Facts, LoadingOrError, PageHeader, Panel, ProjectBadge } from '@/components/page-parts'
import { QuotationList } from '@/components/quotation-list'
import { ProjectDialog } from '@/components/sales-dialogs'
import { Button, buttonVariants } from '@/components/ui/button'
import { t } from '@/i18n'
import { addedLine, formatPhone } from '@/lib/format'
import { useCompany, type Page, type Project, type QuotationRow } from '@/lib/sales'
import { useApi } from '@/lib/use-api'

export function ProjectPage() {
  const { id = '' } = useParams()
  const { base } = useCompany()
  const { data: project, error, setData } = useApi<Project>(`${base}/projects/${id}`)
  const [page, setPage] = useState(1)
  const quotations = useApi<Page<QuotationRow>>(`${base}/quotations?projectId=${id}&page=${page}`, {
    keepPrevious: true,
  })
  const [editing, setEditing] = useState(false)

  if (!project) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={t('projects.one')} crumbs={[{ to: '/projects', label: t('projects.title') }]} />
        <LoadingOrError error={error} />
      </div>
    )
  }
  const { customer } = project

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={project.name}
        crumbs={[
          { to: '/clients', label: t('clients.title') },
          { to: `/clients/${customer.id}`, label: customer.name },
        ]}
        badge={<ProjectBadge status={project.status} />}
      >
        <Button variant="outline" className="h-12 md:h-9" onClick={() => setEditing(true)}>
          <Pencil /> {t('common.edit')}
        </Button>
        <Link to={`/quotations/new?project=${project.id}`} className={buttonVariants({ className: 'h-12 md:h-9' })}>
          <FilePlus2 /> {t('quotations.new')}
        </Link>
      </PageHeader>
      <Panel>
        <Facts
          items={[
            [
              t('projects.client'),
              <Link key="client" className="text-link hover:underline" to={`/clients/${customer.id}`}>
                {customer.name}
              </Link>,
            ],
            [
              t('fields.phone'),
              customer.phone ? (
                <a className="text-link hover:underline" dir="ltr" href={`tel:${customer.phone}`}>
                  {formatPhone(customer.phone)}
                </a>
              ) : null,
            ],
            [t('projects.systemSize'), project.systemSizeKw ? t('common.kw', { size: project.systemSizeKw }) : null],
            [t('projects.address'), project.address ?? [customer.address, customer.city].filter(Boolean).join(', ')],
            [t('fields.notes'), project.notes],
            [t('projects.added'), addedLine(project)],
          ]}
        />
      </Panel>
      <QuotationList
        title={t('projects.quotations')}
        data={quotations.data}
        error={quotations.error}
        onPage={setPage}
        empty={t('projects.noQuotations')}
      />
      {editing ? (
        <ProjectDialog
          project={project}
          customerId={customer.id}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setData(saved)
            setEditing(false)
            toast.success(t('projects.saved'))
          }}
        />
      ) : null}
    </div>
  )
}
