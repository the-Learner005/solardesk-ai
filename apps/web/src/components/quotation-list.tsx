import type { ComponentProps } from 'react'
import { ListPanel, QuotationBadge, RowLink } from '@/components/page-parts'
import { t } from '@/i18n'
import { formatDay } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { type QuotationRow } from '@/lib/sales'

export function QuotationList(props: Omit<ComponentProps<typeof ListPanel<QuotationRow>>, 'row'>) {
  return (
    <ListPanel
      {...props}
      row={(quotation) => (
        <RowLink
          to={`/quotations/${quotation.id}`}
          title={t('quotations.rowTitle', { number: quotation.reference, client: quotation.customerName })}
          text={t('quotations.rowText', { project: quotation.project.name, date: formatDay(quotation.issueDate) })}
          right={
            <>
              <span className="font-medium tabular-nums">{formatMoney(quotation.total)}</span>
              <QuotationBadge quotation={quotation} />
            </>
          }
        />
      )}
    />
  )
}
