import { FilePlus2 } from 'lucide-react'
import { Link } from 'react-router'
import { FilterChips, PageHeader, SearchBox } from '@/components/page-parts'
import { QuotationList } from '@/components/quotation-list'
import { buttonVariants } from '@/components/ui/button'
import { t } from '@/i18n'
import { QUOTATION_STATUS, useCompany, type Page, type QuotationRow } from '@/lib/sales'
import { useApi } from '@/lib/use-api'
import { useListParams } from '@/lib/use-list-params'

export function QuotationsPage() {
  const { base } = useCompany()
  const list = useListParams()
  const { data, error } = useApi<Page<QuotationRow>>(`${base}/quotations?${list.query}`, { keepPrevious: true })
  const filtered = list.get('search') || list.get('status')

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t('quotations.title')} text={t('quotations.text')}>
        <Link to="/quotations/new" className={buttonVariants({ className: 'h-12 md:h-9' })}>
          <FilePlus2 /> {t('quotations.new')}
        </Link>
      </PageHeader>
      <SearchBox label={t('quotations.search')} value={list.get('search')} onSearch={(text) => list.set('search', text)} />
      <FilterChips value={list.get('status')} options={QUOTATION_STATUS} onChange={(status) => list.set('status', status)} />
      <QuotationList
        data={data}
        error={error}
        onPage={list.setPage}
        empty={filtered ? t('quotations.notFound') : t('quotations.empty')}
      />
    </div>
  )
}
