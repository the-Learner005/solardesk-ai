import { PackagePlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FilterChips, ListPanel, PageHeader, RowText, SearchBox } from '@/components/page-parts'
import { ProductDialog } from '@/components/sales-dialogs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { t } from '@/i18n'
import { formatMoney } from '@/lib/money'
import { CATEGORY, UNIT, useCompany, type Page, type Product } from '@/lib/sales'
import { useApi } from '@/lib/use-api'
import { useListParams } from '@/lib/use-list-params'

const ROW = 'flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3'

export function ProductsPage() {
  const { base, canManageProducts } = useCompany()
  const list = useListParams()
  const { data, error, reload } = useApi<Page<Product>>(`${base}/products?${list.query}`, { keepPrevious: true })
  const [open, setOpen] = useState<Product | 'new' | null>(null)

  let empty = t('products.emptyMember')
  if (list.get('search') || list.get('category')) empty = t('products.notFound')
  else if (canManageProducts) empty = t('products.empty')

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t('products.title')} text={t('products.text')}>
        {canManageProducts ? (
          <Button className="h-12 md:h-9" onClick={() => setOpen('new')}>
            <PackagePlus /> {t('products.add')}
          </Button>
        ) : null}
      </PageHeader>
      <SearchBox label={t('products.search')} value={list.get('search')} onSearch={(text) => list.set('search', text)} />
      <FilterChips value={list.get('category')} options={CATEGORY} onChange={(category) => list.set('category', category)} />
      <ListPanel
        data={data}
        error={error}
        onPage={list.setPage}
        empty={empty}
        row={(product) =>
          canManageProducts ? (
            <button
              type="button"
              onClick={() => setOpen(product)}
              className={`${ROW} outline-none hover:bg-muted/60 focus-visible:bg-muted`}
            >
              <ProductRow product={product} />
            </button>
          ) : (
            <div className={ROW}>
              <ProductRow product={product} />
            </div>
          )
        }
      />
      {canManageProducts ? (
        <Label className="flex min-h-12 w-fit items-center gap-2.5 font-normal text-muted-foreground">
          <Checkbox
            checked={list.get('includeHidden') === 'true'}
            onCheckedChange={(checked) => list.set('includeHidden', checked === true ? 'true' : '')}
          />
          {t('products.showHidden')}
        </Label>
      ) : null}
      {open ? (
        <ProductDialog
          product={open === 'new' ? undefined : open}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null)
            reload()
            toast.success(t('products.saved'))
          }}
        />
      ) : null}
    </div>
  )
}

function ProductRow({ product }: { product: Product }) {
  return (
    <>
      <RowText title={product.name} text={`${product.code} · ${CATEGORY[product.category]}`} />
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <span className="text-sm font-medium tabular-nums">{formatMoney(product.unitPrice)}</span>
        {product.active ? (
          <span className="text-xs text-muted-foreground">{t('products.perUnit', { unit: UNIT[product.unit] })}</span>
        ) : (
          <Badge variant="outline">{t('products.hidden')}</Badge>
        )}
      </span>
    </>
  )
}
