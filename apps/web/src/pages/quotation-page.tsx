import { Check, Copy, Mail, Pencil, Send, Trash2, Undo2, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { FormDialog, TextAreaField, TextField } from '@/components/form-fields'
import { PdfActions } from '@/components/pdf-actions'
import { LoadingOrError, PageHeader, QuotationBadge } from '@/components/page-parts'
import { Button, buttonVariants } from '@/components/ui/button'
import { t } from '@/i18n'
import { api } from '@/lib/api'
import { useSession } from '@/lib/auth-context'
import { formatDay, formatPhone } from '@/lib/format'
import { emailProblem } from '@/lib/validation'
import { formatMoney, formatNumber } from '@/lib/money'
import { pdfFileName } from '@/lib/pdf'
import { projectCrumbs, today, UNIT, useCompany, type Company, type Quotation, type QuotationStatus } from '@/lib/sales'
import { useApi } from '@/lib/use-api'

const BIG = 'h-12 md:h-9'

export function QuotationPage() {
  const { id = '' } = useParams()
  const { base, canManageCompany } = useCompany()
  const navigate = useNavigate()
  const path = `${base}/quotations/${id}`
  const { data: quotation, error, setData } = useApi<Quotation>(path)
  const company = useApi<Company>(base)
  const [asking, setAsking] = useState<'send' | 'delete' | 'email' | null>(null)
  const [busy, setBusy] = useState(false)

  // "Save as PDF" uses the page title as the file name.
  const fileName = quotation ? `${quotation.reference} ${quotation.customerName}` : null
  useEffect(() => {
    if (!fileName) return
    const before = document.title
    document.title = fileName
    return () => {
      document.title = before
    }
  }, [fileName])

  if (!quotation || !company.data) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={t('quotations.paperTitle')} crumbs={[{ to: '/quotations', label: t('quotations.title') }]} />
        <LoadingOrError error={error ?? company.error} />
      </div>
    )
  }

  const { status, version } = quotation
  const number = quotation.reference
  const changeStatus = (next: QuotationStatus) =>
    api<Quotation>(`${path}/status`, { method: 'PUT', body: { status: next, version } }).then(setData)

  /** Buttons without a dialog: one at a time, errors as a message. */
  async function run(action: () => Promise<unknown>, done?: string) {
    setBusy(true)
    try {
      await action()
      if (done) toast.success(done)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    const made = await api<Quotation>(`${path}/copy`, {
      body: { issueDate: today(), validUntil: today(company.data?.quotationValidDays) },
    })
    toast.success(t('quotations.copied', { number: made.reference }))
    navigate(`/quotations/${made.id}/edit`)
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={number}
        badge={<QuotationBadge quotation={quotation} />}
        crumbs={projectCrumbs(quotation.project)}
        text={t('quotations.madeBy', { name: quotation.createdBy?.user.name ?? t('quotations.someone') })}
      >
        {status === 'DRAFT' ? (
          <>
            <Button variant="destructive" className={BIG} onClick={() => setAsking('delete')}>
              <Trash2 /> {t('common.delete')}
            </Button>
            <Link to={`/quotations/${id}/edit`} className={buttonVariants({ variant: 'outline', className: BIG })}>
              <Pencil /> {t('common.edit')}
            </Link>
          </>
        ) : (
          <Button variant="outline" className={BIG} disabled={busy} onClick={() => run(copy)}>
            <Copy /> {t('quotations.copy')}
          </Button>
        )}
        <Button variant="outline" className={BIG} onClick={() => setAsking('email')}>
          <Mail /> {t('quotations.email')}
        </Button>
        <PdfActions
          path={`${path}/pdf`}
          fileName={pdfFileName(quotation.reference, quotation.customerName)}
          title={quotation.reference}
        />
        {status === 'DRAFT' ? (
          <Button className={BIG} onClick={() => setAsking('send')}>
            <Send /> {t('quotations.markSent')}
          </Button>
        ) : null}
        {status === 'SENT' ? (
          <>
            <Button
              variant="outline"
              className={BIG}
              disabled={busy}
              onClick={() => run(() => changeStatus('REJECTED'), t('quotations.markedRejected'))}
            >
              <X /> {t('quotations.rejected')}
            </Button>
            <Button
              className={BIG}
              disabled={busy}
              onClick={() => run(() => changeStatus('ACCEPTED'), t('quotations.markedAccepted'))}
            >
              <Check /> {t('quotations.accepted')}
            </Button>
          </>
        ) : null}
        {status === 'ACCEPTED' || status === 'REJECTED' ? (
          <Button
            variant="outline"
            className={BIG}
            disabled={busy}
            onClick={() => run(() => changeStatus('SENT'), t('quotations.undone'))}
          >
            <Undo2 /> {t(`quotations.undo.${status}`)}
          </Button>
        ) : null}
      </PageHeader>

      {canManageCompany && (!company.data.phone || !company.data.address) ? (
        <p className="rounded-xl bg-primary/20 px-4 py-3 text-sm print:hidden">
          {t('quotations.missingCompany')}{' '}
          <Link to="/company" className="font-medium text-link underline">
            {t('quotations.addCompany')}
          </Link>
        </p>
      ) : null}

      <QuotationPaper quotation={quotation} company={company.data} />

      {asking === 'send' ? (
        <FormDialog
          title={t('quotations.sentQuestion')}
          description={t('quotations.sentText')}
          submitLabel={t('quotations.markSent')}
          onClose={() => setAsking(null)}
          onSubmit={async () => {
            await changeStatus('SENT')
            setAsking(null)
            toast.success(t('quotations.markedSent'))
          }}
        />
      ) : null}
      {asking === 'email' ? (
        <EmailDialog
          quotation={quotation}
          company={company.data}
          path={path}
          onClose={() => setAsking(null)}
          onSent={(updated) => {
            setData(updated)
            setAsking(null)
          }}
        />
      ) : null}
      {asking === 'delete' ? (
        <FormDialog
          title={t('quotations.deleteQuestion', { number })}
          description={t('quotations.deleteText')}
          submitLabel={t('quotations.deleteDraft')}
          onClose={() => setAsking(null)}
          onSubmit={async () => {
            await api(path, { method: 'DELETE' })
            toast.success(t('quotations.deleted'))
            navigate(`/projects/${quotation.project.id}`, { replace: true })
          }}
        />
      ) : null}
    </div>
  )
}

/** Emails the PDF to the client. The message can be changed before sending. */
function EmailDialog({
  quotation,
  company,
  path,
  onClose,
  onSent,
}: {
  quotation: Quotation
  company: Company
  path: string
  onClose: () => void
  onSent: (quotation: Quotation) => void
}) {
  const { user } = useSession()
  const [to, setTo] = useState(quotation.customerEmail ?? '')
  const [message, setMessage] = useState(() =>
    t('quotations.emailDefault', {
      client: quotation.customerName,
      number: quotation.reference,
      sender: user.name,
      company: company.name,
    }),
  )

  async function send() {
    const problem = emailProblem(to)
    if (problem) throw new Error(problem)
    if (!message.trim()) throw new Error(t('validation.emailMessage'))
    const updated = await api<Quotation>(`${path}/email`, {
      body: { to, message, version: quotation.version },
    })
    toast.success(t('quotations.emailed', { to: to.trim() }))
    onSent(updated)
  }

  return (
    <FormDialog
      title={t('quotations.emailTitle', { number: quotation.reference })}
      description={quotation.status === 'DRAFT' ? t('quotations.emailDraftText') : t('quotations.emailText')}
      submitLabel={t('quotations.emailSend')}
      onSubmit={send}
      onClose={onClose}
    >
      <TextField
        label={t('quotations.emailTo')}
        type="email"
        dir="ltr"
        autoComplete="off"
        placeholder={t('fields.emailPlaceholder')}
        value={to}
        maxLength={254}
        onChange={setTo}
      />
      <TextAreaField label={t('quotations.emailMessage')} rows={8} value={message} maxLength={3000} onChange={setMessage} />
    </FormDialog>
  )
}

/** The quotation as the client sees it. This part is what gets printed. */
function QuotationPaper({ quotation, company }: { quotation: Quotation; company: Company }) {
  const companyLines = [
    [company.address, company.city].filter(Boolean).join(', '),
    company.phone ? formatPhone(company.phone) : null,
    company.email,
  ].filter(Boolean)
  const clientLines = [
    quotation.customerAddress,
    quotation.customerPhone ? formatPhone(quotation.customerPhone) : null,
    quotation.customerEmail,
  ].filter(Boolean)
  const size = quotation.project.systemSizeKw

  return (
    <article className="flex flex-col gap-6 rounded-xl border border-border bg-card p-4 text-sm sm:p-8 print:border-0 print:p-0">
      <header className="flex flex-col justify-between gap-4 border-b-4 border-primary pb-5 sm:flex-row print:flex-row">
        <div className="flex flex-col gap-1">
          <p className="font-heading text-2xl font-semibold">{company.name}</p>
          {companyLines.map((text) => (
            <p key={text} className="text-muted-foreground">
              {text}
            </p>
          ))}
        </div>
        <div className="flex flex-col gap-1 sm:text-end print:text-end">
          <p className="font-heading text-xl font-medium">
            {quotation.status === 'DRAFT' ? t('quotations.paperDraft') : t('quotations.paperTitle')}
          </p>
          <p>{quotation.reference}</p>
          <p className="text-muted-foreground">{t('quotations.date', { date: formatDay(quotation.issueDate) })}</p>
          <p className="text-muted-foreground">{t('quotations.validDate', { date: formatDay(quotation.validUntil) })}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 print:grid-cols-2">
        <Block label={t('quotations.paperFor')}>
          <p className="font-medium">{quotation.customerName}</p>
          {clientLines.map((text) => (
            <p key={text} className="break-words text-muted-foreground">
              {text}
            </p>
          ))}
        </Block>
        <Block label={t('quotations.paperProject')}>
          <p className="font-medium">{quotation.project.name}</p>
          {size ? <p className="text-muted-foreground">{t('quotations.paperSize', { size })}</p> : null}
          {quotation.notes ? <p className="whitespace-pre-line text-muted-foreground">{quotation.notes}</p> : null}
        </Block>
      </div>

      {/* Phones: one block per item. */}
      <ol className="divide-y divide-border border-y border-border sm:hidden print:hidden">
        {quotation.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-3 py-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium break-words whitespace-pre-line">{item.description}</span>
              {item.memo ? <span className="text-xs break-words text-muted-foreground">{item.memo}</span> : null}
              <span className="text-xs text-muted-foreground tabular-nums">
                {t('quotations.itemLine', {
                  quantity: formatNumber(item.quantity),
                  unit: UNIT[item.unit],
                  price: formatNumber(item.unitPrice),
                })}
              </span>
            </div>
            <span className="shrink-0 tabular-nums">{formatNumber(item.lineTotal)}</span>
          </li>
        ))}
      </ol>

      {/* Wider screens and paper: the full table. */}
      <table className="hidden w-full border-collapse sm:table print:table">
        <thead>
          <tr className="border-b border-foreground text-start [&>th]:py-2 [&>th]:pe-3 [&>th]:text-start [&>th]:font-medium">
            <th>#</th>
            <th className="w-full">{t('quotations.paperItem')}</th>
            <th className="text-end!">{t('quotations.paperQty')}</th>
            <th>{t('quotations.unit')}</th>
            <th className="text-end!">{t('quotations.paperPrice')}</th>
            <th className="pe-0! text-end!">{t('quotations.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {quotation.items.map((item, i) => (
            <tr key={item.id} className="break-inside-avoid border-b border-border align-top tabular-nums [&>td]:py-2.5 [&>td]:pe-3">
              <td className="text-muted-foreground">{i + 1}</td>
              <td>
                <span className="whitespace-pre-line">{item.description}</span>
                {item.memo ? <span className="block text-xs text-muted-foreground">{item.memo}</span> : null}
                {item.code ? <span className="block text-xs text-muted-foreground">{item.code}</span> : null}
              </td>
              <td className="text-end">{formatNumber(item.quantity)}</td>
              <td>{UNIT[item.unit]}</td>
              <td className="text-end">{formatNumber(item.unitPrice)}</td>
              <td className="pe-0! text-end">{formatNumber(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="flex w-full break-inside-avoid flex-col gap-2 self-end tabular-nums sm:w-72 print:w-72">
        <Amount label={t('quotations.subtotal')} value={formatMoney(quotation.subtotal)} />
        {Number(quotation.discount) > 0 ? (
          <Amount label={t('quotations.discountLine')} value={`- ${formatMoney(quotation.discount)}`} />
        ) : null}
        {Number(quotation.taxPercent) > 0 ? (
          <Amount
            label={t('quotations.taxPercent', { percent: formatNumber(quotation.taxPercent) })}
            value={formatMoney(quotation.taxAmount)}
          />
        ) : null}
        <div className="flex justify-between border-t-2 border-foreground pt-2 font-heading text-lg font-semibold">
          <dt>{t('quotations.total')}</dt>
          <dd>{formatMoney(quotation.total)}</dd>
        </div>
      </dl>

      {quotation.terms ? (
        <Block label={t('quotations.terms')}>
          <p className="break-words whitespace-pre-line text-muted-foreground">{quotation.terms}</p>
        </Block>
      ) : null}
    </article>
  )
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
