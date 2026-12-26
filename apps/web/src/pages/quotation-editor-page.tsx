import { FolderPlus, Loader2, Package, PenLine, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { FormError } from '@/components/form-error'
import { NumberField, SelectField, TextAreaField, TextField } from '@/components/form-fields'
import { FormActions, LoadingOrError, PageHeader, Panel, ProjectBadge, RowText } from '@/components/page-parts'
import { RecordPicker } from '@/components/record-picker'
import { ClientDialog, ProjectDialog } from '@/components/sales-dialogs'
import { Button } from '@/components/ui/button'
import { useUnsavedChanges } from '@/lib/unsaved-changes'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'
import { api } from '@/lib/api'
import { formatPhone } from '@/lib/format'
import { formatMoney, lineTotal, previewTotals } from '@/lib/money'
import {
  projectCrumbs,
  today,
  UNIT,
  useCompany,
  type ClientRow,
  type Company,
  type Product,
  type ProductUnit,
  type Project,
  type ProjectRow,
  type Quotation,
} from '@/lib/sales'
import { useApi } from '@/lib/use-api'

const { limits, numbers } = appConfig
const optional = (label: string) => t('common.optional', { label })

/** /quotations/new: choose the client and project, then fill in the quotation. */
export function NewQuotationPage() {
  const { base } = useCompany()
  const [params, setParams] = useSearchParams()
  const projectId = params.get('project')
  const project = useApi<Project>(projectId ? `${base}/projects/${projectId}` : null)
  const company = useApi<Company>(base)

  if (!projectId) return <ChooseProject onChosen={(id) => setParams({ project: id }, { replace: true })} />
  if (!project.data || !company.data) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={t('quotations.new')} crumbs={[{ to: '/quotations', label: t('quotations.title') }]} />
        <LoadingOrError error={project.error ?? company.error} />
      </div>
    )
  }
  return (
    <QuotationForm
      project={project.data}
      terms={company.data.quotationTerms ?? ''}
      validDays={company.data.quotationValidDays}
    />
  )
}

/** /quotations/:id/edit */
export function EditQuotationPage() {
  const { id = '' } = useParams()
  const { base } = useCompany()
  const { data, error } = useApi<Quotation>(`${base}/quotations/${id}`)
  if (!data || data.status !== 'DRAFT') {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={t('common.edit')} crumbs={[{ to: '/quotations', label: t('quotations.title') }, { to: `/quotations/${id}`, label: t('quotations.back') }]} />
        <LoadingOrError error={data ? t('quotations.notDraft') : error} />
      </div>
    )
  }
  return <QuotationForm project={data.project} quotation={data} terms={data.terms ?? ''} validDays={0} />
}

/** Steps 1 and 2: who is it for, and which of their projects. */
function ChooseProject({ onChosen }: { onChosen: (projectId: string) => void }) {
  const { base } = useCompany()
  const [client, setClient] = useState<{ id: string; name: string } | null>(null)
  const [adding, setAdding] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t('quotations.new')}
        text={client ? t('quotations.step2', { client: client.name }) : t('quotations.step1')}
        crumbs={[{ to: '/quotations', label: t('quotations.title') }]}
      >
        {client ? (
          <Button variant="outline" className="h-12 md:h-9" onClick={() => setClient(null)}>
            {t('quotations.changeClient')}
          </Button>
        ) : null}
        <Button className="h-12 md:h-9" onClick={() => setAdding(true)}>
          {client ? <FolderPlus /> : <UserPlus />}
          {client ? t('quotations.newProject') : t('quotations.newClient')}
        </Button>
      </PageHeader>
      {client ? (
        <RecordPicker<ProjectRow>
          key="projects"
          path={`${base}/projects`}
          filter={{ customerId: client.id }}
          label={t('quotations.searchProjects')}
          empty={t('quotations.noProjects')}
          onPick={(project) => onChosen(project.id)}
          row={(project) => (
            <>
              <RowText
                title={project.name}
                text={project.systemSizeKw ? t('common.kw', { size: project.systemSizeKw }) : null}
              />
              <ProjectBadge status={project.status} />
            </>
          )}
        />
      ) : (
        <RecordPicker<ClientRow>
          key="clients"
          path={`${base}/customers`}
          label={t('clients.search')}
          empty={t('quotations.noClients')}
          onPick={setClient}
          row={(row) => (
            <RowText title={row.name} text={[row.phone ? formatPhone(row.phone) : null, row.city].filter(Boolean).join(' · ')} />
          )}
        />
      )}
      {adding && client ? (
        <ProjectDialog customerId={client.id} onClose={() => setAdding(false)} onSaved={(project) => onChosen(project.id)} />
      ) : null}
      {adding && !client ? (
        <ClientDialog
          onClose={() => setAdding(false)}
          onSaved={(saved) => {
            setClient(saved)
            setAdding(false)
          }}
        />
      ) : null}
    </div>
  )
}

interface Line {
  key: number
  productId: string | null
  code: string | null
  description: string
  memo: string
  unit: ProductUnit
  quantity: string
  unitPrice: string
}

let nextKey = 1

/** Step 3: the items, dates, discount, tax and terms. */
function QuotationForm({
  project,
  quotation,
  terms: startingTerms,
  validDays,
}: {
  project: { id: string; name: string; customer: { id: string; name: string } }
  quotation?: Quotation
  terms: string
  /** For a new quotation: "valid until" is this many days after today (Settings page). */
  validDays: number
}) {
  const { base } = useCompany()
  const navigate = useNavigate()
  const [lines, setLines] = useState<Line[]>(() =>
    (quotation?.items ?? []).map((item) => ({
      key: nextKey++,
      productId: item.productId,
      code: item.code,
      description: item.description,
      memo: item.memo ?? '',
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  )
  const [issueDate, setIssueDate] = useState(quotation?.issueDate ?? today())
  const [validUntil, setValidUntil] = useState(quotation?.validUntil ?? today(validDays))
  const [discount, setDiscount] = useState(quotation?.discount ?? '')
  const [taxPercent, setTaxPercent] = useState(quotation?.taxPercent ?? '')
  const [notes, setNotes] = useState(quotation?.notes ?? '')
  const [terms, setTerms] = useState(startingTerms)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const totals = previewTotals(lines, discount || '0', taxPercent || '0')

  // Unsaved changes: what the form holds now, compared with how it started.
  const snapshot = JSON.stringify({
    lines: lines.map(({ key: _key, ...line }) => line),
    issueDate,
    validUntil,
    discount,
    taxPercent,
    notes,
    terms,
  })
  const [initial] = useState(snapshot)
  const dirty = snapshot !== initial
  const { allowLeave } = useUnsavedChanges(dirty, async () => (await persist()) !== null)
  const backTo = quotation ? `/quotations/${quotation.id}` : `/projects/${project.id}`
  const change = (key: number, part: Partial<Line>) =>
    setLines((all) => all.map((line) => (line.key === key ? { ...line, ...part } : line)))

  /** The same product twice raises the quantity, when it is a whole number. */
  function addProduct(product: Product) {
    setPicking(false)
    const same = lines.find((line) => line.productId === product.id && /^\d+$/.test(line.quantity))
    if (same) {
      change(same.key, { quantity: String(Number(same.quantity) + 1) })
      return
    }
    setLines((all) => [
      ...all,
      {
        key: nextKey++,
        productId: product.id,
        code: product.code,
        // The long text for quotations when the product has one.
        description: product.description ?? product.name,
        memo: '',
        unit: product.unit,
        quantity: '1',
        unitPrice: product.unitPrice,
      },
    ])
  }

  function addTypedLine() {
    setLines((all) => [
      ...all,
      { key: nextKey++, productId: null, code: null, description: '', memo: '', unit: 'JOB', quantity: '1', unitPrice: '' },
    ])
  }

  function problem(): string | null {
    if (lines.length === 0) return t('validation.noItems')
    for (const [i, line] of lines.entries()) {
      if (!line.description.trim()) return t('validation.itemDescription', { n: i + 1 })
      if (lineTotal(line.quantity, line.unitPrice) === null || Number(line.quantity) <= 0) {
        return t('validation.itemNumbers', { n: i + 1 })
      }
    }
    if (totals.discountTooBig) return t('validation.discountTooBig')
    const maxTax = numbers.taxPercent.max
    if (Number(taxPercent || 0) > maxTax) return t('validation.taxTooBig', { max: maxTax })
    if (!issueDate || !validUntil) return t('validation.dates')
    if (validUntil < issueDate) return t('validation.datesOrder')
    return null
  }

  /** Saves and returns the quotation, or null (the problem is shown above the button). */
  async function persist(): Promise<Quotation | null> {
    const found = problem()
    setError(found)
    if (found || saving) return null
    setSaving(true)
    const body = {
      issueDate,
      validUntil,
      discount: discount || '0',
      taxPercent: taxPercent || '0',
      notes,
      terms,
      items: lines.map((line) => ({
        productId: line.productId,
        description: line.description,
        memo: line.memo,
        unit: line.unit,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
    }
    try {
      const saved = quotation
        ? await api<Quotation>(`${base}/quotations/${quotation.id}`, {
            method: 'PUT',
            body: { ...body, version: quotation.version },
          })
        : await api<Quotation>(`${base}/quotations`, { body: { ...body, projectId: project.id } })
      toast.success(t('quotations.saved', { number: saved.reference }))
      setSaving(false)
      return saved
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
      return null
    }
  }

  async function save() {
    const saved = await persist()
    if (!saved) return
    allowLeave()
    navigate(`/quotations/${saved.id}`, { replace: true })
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={quotation ? t('quotations.editTitle', { number: quotation.reference }) : t('quotations.new')}
        text={t('quotations.for', { client: project.customer.name, project: project.name })}
        crumbs={[
          ...projectCrumbs(project),
          ...(quotation ? [{ to: `/quotations/${quotation.id}`, label: quotation.reference }] : []),
        ]}
      />

      <Panel title={t('quotations.items')}>
        {lines.length === 0 ? (
          <p className="px-4 pt-6 text-center text-sm text-muted-foreground">{t('quotations.itemsEmpty')}</p>
        ) : null}
        <ol className="divide-y divide-border">
          {lines.map((line, i) => {
            const amount = lineTotal(line.quantity, line.unitPrice)
            return (
              <li
                key={line.key}
                className="grid grid-cols-2 gap-3 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_6.5rem_7rem_9rem_8rem_auto] lg:items-end"
              >
                <div className="col-span-2 flex flex-col gap-3 lg:col-span-1">
                  <TextAreaField
                    label={`${i + 1}. ${line.code ?? t('quotations.description')}`}
                    rows={2}
                    value={line.description}
                    maxLength={limits.itemDescription}
                    onChange={(description) => change(line.key, { description })}
                  />
                  <TextField
                    label={optional(t('quotations.memo'))}
                    placeholder={t('quotations.memoPlaceholder')}
                    value={line.memo}
                    maxLength={limits.itemMemo}
                    onChange={(memo) => change(line.key, { memo })}
                  />
                </div>
                <NumberField
                  label={t('quotations.quantity')}
                  rule={numbers.quantity}
                  value={line.quantity}
                  onChange={(quantity) => change(line.key, { quantity })}
                />
                <SelectField label={t('quotations.unit')} value={line.unit} options={UNIT} onChange={(unit) => change(line.key, { unit })} />
                <NumberField
                  label={t('quotations.price')}
                  rule={numbers.price}
                  value={line.unitPrice}
                  onChange={(unitPrice) => change(line.key, { unitPrice })}
                />
                <div className="flex flex-col justify-end gap-1.5 text-end">
                  <span className="text-xs text-muted-foreground">{t('quotations.amount')}</span>
                  <output className="flex h-12 items-center justify-end font-medium tabular-nums md:h-9">
                    {amount === null ? '–' : formatMoney(amount)}
                  </output>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-12 text-muted-foreground md:h-9"
                  aria-label={t('quotations.removeItem', { n: i + 1 })}
                  onClick={() => setLines((all) => all.filter((other) => other.key !== line.key))}
                >
                  <Trash2 /> <span className="lg:hidden">{t('common.remove')}</span>
                </Button>
              </li>
            )
          })}
        </ol>
        <div className="flex flex-wrap gap-2 p-4 *:flex-1 sm:*:flex-none">
          <Button type="button" className="h-12 md:h-9" onClick={() => setPicking(true)}>
            <Package /> {t('quotations.addProduct')}
          </Button>
          <Button type="button" variant="outline" className="h-12 md:h-9" onClick={addTypedLine}>
            <PenLine /> {t('quotations.typeLine')}
          </Button>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title={t('quotations.details')}>
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
            <TextField label={t('quotations.issueDate')} type="date" value={issueDate} onChange={setIssueDate} />
            <TextField label={t('quotations.validUntil')} type="date" min={issueDate} value={validUntil} onChange={setValidUntil} />
            <TextAreaField
              className="sm:col-span-2"
              label={optional(t('quotations.summary'))}
              placeholder={t('quotations.summaryPlaceholder')}
              value={notes}
              maxLength={limits.notes}
              onChange={setNotes}
            />
            <TextAreaField
              className="sm:col-span-2"
              label={optional(t('quotations.terms'))}
              value={terms}
              maxLength={limits.terms}
              onChange={setTerms}
            />
          </div>
        </Panel>
        <Panel title={t('quotations.totalTitle')}>
          <div className="grid grid-cols-2 gap-4 p-4">
            <NumberField label={t('quotations.discount')} placeholder="0" rule={numbers.discount} value={discount} onChange={setDiscount} />
            <NumberField label={t('quotations.tax')} placeholder="0" rule={numbers.taxPercent} value={taxPercent} onChange={setTaxPercent} />
          </div>
          <dl className="flex flex-col gap-2 border-t border-border p-4 text-sm tabular-nums">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t('quotations.subtotal')}</dt>
              <dd>{formatMoney(totals.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t('quotations.taxLine')}</dt>
              <dd>{formatMoney(totals.taxAmount)}</dd>
            </div>
            <div className="flex justify-between font-heading text-xl font-semibold">
              <dt>{t('quotations.total')}</dt>
              <dd>{totals.discountTooBig ? '–' : formatMoney(totals.total)}</dd>
            </div>
          </dl>
        </Panel>
      </div>

      <FormError message={error} />
      <FormActions>
        <Button variant="outline" className="h-12 md:h-10" disabled={saving} onClick={() => navigate(backTo)}>
          {t('common.cancel')}
        </Button>
        <Button className="h-12 sm:px-6 md:h-10" disabled={saving} onClick={save}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          {t('quotations.save')}
        </Button>
      </FormActions>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('quotations.addProduct')}</DialogTitle>
            <DialogDescription>{t('quotations.addProductText')}</DialogDescription>
          </DialogHeader>
          <RecordPicker<Product>
            path={`${base}/products`}
            label={t('products.search')}
            empty={t('quotations.noProducts')}
            onPick={addProduct}
            row={(product) => (
              <>
                <RowText title={product.name} text={[product.code, product.description].filter(Boolean).join(' · ')} />
                <span className="shrink-0 text-sm tabular-nums">{formatMoney(product.unitPrice)}</span>
              </>
            )}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
