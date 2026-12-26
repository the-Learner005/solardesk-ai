import { Check, Eye, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { AddressField, CityField } from '@/components/company-location-fields'
import { FormError } from '@/components/form-error'
import { FormDialog, NumberField, PhoneField, TextAreaField, TextField } from '@/components/form-fields'
import { FormActions, LoadingOrError, PageHeader, Panel } from '@/components/page-parts'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'
import { api } from '@/lib/api'
import { useSession } from '@/lib/auth-context'
import { formatPhone } from '@/lib/format'
import { NotAnImageError, shrinkImage, useApiImage } from '@/lib/images'
import { openPdf } from '@/lib/pdf'
import { formatReference, IMAGE_KINDS, useCompany, type Company, type ImageKind, type QuotationThemes } from '@/lib/sales'
import { useUnsavedChanges } from '@/lib/unsaved-changes'
import { useApi } from '@/lib/use-api'
import { emailProblem, locationProblem } from '@/lib/validation'

const { limits, numbers, images: imageRules } = appConfig
const optional = (label: string) => t('common.optional', { label })
const BIG = 'h-12 md:h-9'

/** Letterhead, quotation design, pictures and numbering. Super admin only. */
export function CompanyPage() {
  const { base, canManageCompany } = useCompany()
  const { data, error, setData } = useApi<Company>(canManageCompany ? base : null)
  const themes = useApi<QuotationThemes>(canManageCompany ? `${base}/quotation-themes` : null)
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t('company.title')} text={t('company.text')} />
      {!canManageCompany ? (
        <Panel>
          <p className="p-5 text-sm text-muted-foreground">{t('company.onlySuperAdmin')}</p>
        </Panel>
      ) : data && themes.data ? (
        <>
          <DetailsForm company={data} onSaved={setData} />
          <ImagesPanel company={data} onSaved={setData} />
          <DesignForm company={data} themes={themes.data} onSaved={setData} />
        </>
      ) : (
        <LoadingOrError error={error ?? themes.error} />
      )}
    </div>
  )
}

interface SectionProps {
  company: Company
  onSaved: (company: Company) => void
}

/** A panel with a short explanation under its title. */
function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <Panel title={title}>
      {text ? <p className="px-4 pt-4 text-sm text-muted-foreground sm:px-6">{text}</p> : null}
      {children}
    </Panel>
  )
}

function SaveButton({ saving, dirty }: { saving: boolean; dirty: boolean }) {
  return (
    <Button type="submit" className={`${BIG} sm:px-6`} disabled={saving || !dirty}>
      {saving ? <Loader2 className="animate-spin" /> : null}
      {t('common.save')}
    </Button>
  )
}

/** Puts the form back as it was saved. Only useful when something changed. */
function DiscardButton({ dirty, saving, onClick }: { dirty: boolean; saving: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" className={BIG} disabled={!dirty || saving} onClick={onClick}>
      {t('common.discardChanges')}
    </Button>
  )
}

function detailsOf(company: Company) {
  return {
    name: company.name,
    phone: company.phone ? formatPhone(company.phone) : '',
    phone2: company.phone2 ? formatPhone(company.phone2) : '',
    email: company.email ?? '',
    website: company.website ?? '',
    address: company.address ?? '',
    city: company.city ?? '',
    branchAddress: company.branchAddress ?? '',
    quotationTerms: company.quotationTerms ?? '',
  }
}

function DetailsForm({ company, onSaved }: SectionProps) {
  const { base } = useCompany()
  const { refreshSession } = useSession()
  const [form, setForm] = useState(() => detailsOf(company))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value })
  const dirty = JSON.stringify(form) !== JSON.stringify(detailsOf(company))
  useUnsavedChanges(dirty, persist)

  function discard() {
    setForm(detailsOf(company))
    setError(null)
  }

  /** True when saved; otherwise the problem is shown on the form. */
  async function persist(): Promise<boolean> {
    const found =
      (form.name.trim().length < 2 ? t('validation.companyName') : null) ??
      (form.email.trim() ? emailProblem(form.email) : null) ??
      locationProblem(form.city, form.address)
    setError(found)
    if (found) return false
    setSaving(true)
    try {
      const saved = await api<Company>(base, { method: 'PUT', body: form })
      onSaved(saved)
      setForm(detailsOf(saved)) // as the server keeps it (e.g. phone format)
      await refreshSession() // the new name in the sidebar
      toast.success(t('company.saved'))
      return true
    } catch (err) {
      setError((err as Error).message)
      return false
    } finally {
      setSaving(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void persist()
  }

  return (
    <Section title={t('company.detailsTitle')}>
      <form onSubmit={submit} className="flex max-w-3xl flex-col gap-4 p-4 sm:p-6" noValidate>
        <FormError message={error} />
        <TextField label={t('company.name')} value={form.name} onChange={set('name')} maxLength={limits.name} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PhoneField
            label={t('company.phone')}
            placeholder={t('fields.phonePlaceholder')}
            value={form.phone}
            onChange={set('phone')}
            maxLength={limits.phone}
          />
          <PhoneField
            label={optional(t('company.phone2'))}
            placeholder={t('fields.phonePlaceholder')}
            value={form.phone2}
            onChange={set('phone2')}
            maxLength={limits.phone}
          />
          <TextField
            label={t('company.email')}
            type="email"
            dir="ltr"
            placeholder={t('company.emailPlaceholder')}
            value={form.email}
            onChange={set('email')}
            maxLength={limits.email}
          />
          <TextField
            label={optional(t('company.website'))}
            dir="ltr"
            inputMode="url"
            placeholder={t('company.websitePlaceholder')}
            value={form.website}
            onChange={set('website')}
            maxLength={limits.website}
          />
        </div>
        <AddressField value={form.address} onChange={set('address')} />
        <CityField value={form.city} onChange={set('city')} />
        <TextField
          label={optional(t('company.branchAddress'))}
          placeholder={t('company.branchPlaceholder')}
          value={form.branchAddress}
          onChange={set('branchAddress')}
          maxLength={limits.address}
        />
        <TextAreaField
          label={t('company.terms')}
          hint={t('company.termsHint')}
          placeholder={t('company.termsPlaceholder')}
          value={form.quotationTerms}
          maxLength={limits.terms}
          onChange={set('quotationTerms')}
        />
        <FormActions>
          <DiscardButton dirty={dirty} saving={saving} onClick={discard} />
          <SaveButton saving={saving} dirty={dirty} />
        </FormActions>
      </form>
    </Section>
  )
}

function ImagesPanel({ company, onSaved }: SectionProps) {
  return (
    <Section title={t('company.imagesTitle')} text={t('company.imagesText')}>
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3 sm:p-6">
        {IMAGE_KINDS.map((kind) => (
          <ImageCard key={kind} kind={kind} version={company.images[kind]} onSaved={onSaved} />
        ))}
      </div>
    </Section>
  )
}

function ImageCard({
  kind,
  version,
  onSaved,
}: {
  kind: ImageKind
  version: string | null
  onSaved: (company: Company) => void
}) {
  const { base } = useCompany()
  const path = `${base}/images/${kind}`
  // The version in the address makes a new upload show at once.
  const url = useApiImage(version ? `${path}?v=${version}` : null)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  const name = t(`company.images.${kind}`)

  async function upload(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const blob = await shrinkImage(file, imageRules[kind])
      if (blob.size > imageRules.maxBytes) throw new Error(t('company.imageNotImage'))
      const form = new FormData()
      form.append('file', blob, `${kind}.${blob.type === 'image/png' ? 'png' : 'jpg'}`)
      onSaved(await api<Company>(path, { method: 'PUT', body: form }))
      toast.success(t('company.imageSaved', { name }))
    } catch (err) {
      toast.error(err instanceof NotAnImageError ? t('company.imageNotImage') : (err as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = '' // the same file can be chosen again
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-medium">{name}</p>
        <p className="text-xs text-muted-foreground">{t(`company.imageHints.${kind}`)}</p>
      </div>
      <div className="flex aspect-[16/9] items-center justify-center overflow-hidden rounded-md bg-muted/60 bg-[repeating-conic-gradient(#0000000a_0_25%,transparent_0_50%)] bg-[length:16px_16px]">
        {url ? (
          <img src={url} alt={name} className={kind === 'cover' ? 'size-full object-cover' : 'max-h-full max-w-full object-contain p-2'} />
        ) : (
          <span className="text-xs text-muted-foreground">{t('company.noImage')}</span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => void upload(e.target.files?.[0])}
      />
      <div className="flex gap-2 *:flex-1">
        <Button type="button" variant="outline" className={BIG} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {version ? t('company.replace') : t('company.upload')}
        </Button>
        {version ? (
          <Button
            type="button"
            variant="ghost"
            className={`${BIG} flex-none! text-muted-foreground`}
            aria-label={t('common.remove')}
            disabled={busy}
            onClick={() => setRemoving(true)}
          >
            <Trash2 />
          </Button>
        ) : null}
      </div>
      {removing ? (
        <FormDialog
          title={t('company.imageRemoveQuestion', { name: name.toLowerCase() })}
          description={t('company.imageRemoveText')}
          submitLabel={t('common.remove')}
          onClose={() => setRemoving(false)}
          onSubmit={async () => {
            onSaved(await api<Company>(path, { method: 'DELETE' }))
            setRemoving(false)
            toast.success(t('company.imageRemoved', { name }))
          }}
        />
      ) : null}
    </div>
  )
}

function designOf(company: Company) {
  return {
    quotationTheme: company.quotationTheme,
    themePrimary: company.themePrimary ?? '',
    themeSecondary: company.themeSecondary ?? '',
    showCoverPage: company.showCoverPage,
    quotationPrefix: company.quotationPrefix,
    quotationDigits: String(company.quotationDigits),
    quotationValidDays: String(company.quotationValidDays),
    nextQuotationNumber: String(company.nextQuotationNumber),
  }
}

function DesignForm({ company, themes, onSaved }: SectionProps & { themes: QuotationThemes }) {
  const { base } = useCompany()
  const [form, setForm] = useState(() => designOf(company))
  const dirty = JSON.stringify(form) !== JSON.stringify(designOf(company))
  useUnsavedChanges(dirty, persist)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const theme = themes[form.quotationTheme] ?? Object.values(themes)[0]
  const digits = Number(form.quotationDigits) || 1
  const next = Number(form.nextQuotationNumber) || company.nextQuotationNumber
  const example = formatReference(next, { quotationPrefix: form.quotationPrefix.trim(), quotationDigits: digits })

  function discard() {
    setForm(designOf(company))
    setError(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void persist()
  }

  /** True when saved; otherwise the problem is shown on the form. */
  async function persist(): Promise<boolean> {
    const { min, max } = numbers.quotationDigits
    const days = numbers.quotationValidDays
    const validDays = Number(form.quotationValidDays)
    const found =
      digits < min || digits > max
        ? t('validation.between', { label: t('company.digits'), min, max })
        : validDays < days.min || validDays > days.max
          ? t('validation.between', { label: t('company.validDays'), min: days.min, max: days.max })
          : Number(form.nextQuotationNumber) < 1
          ? t('validation.between', { label: t('company.nextNumber'), min: 1, max: '999999999' })
          : null
    setError(found)
    if (found) return false
    setSaving(true)
    try {
      const saved = await api<Company>(`${base}/quotation-design`, {
          method: 'PUT',
          body: {
            ...form,
            quotationDigits: digits,
            quotationValidDays: validDays,
            nextQuotationNumber: Number(form.nextQuotationNumber),
          },
        })
      onSaved(saved)
      setForm(designOf(saved))
      toast.success(t('company.designSaved'))
      return true
    } catch (err) {
      setError((err as Error).message)
      return false
    } finally {
      setSaving(false)
    }
  }

  async function preview() {
    setPreviewing(true)
    try {
      if (!(await openPdf(`${base}/quotation-design/preview`))) toast.error(t('quotations.popupBlocked'))
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPreviewing(false)
    }
  }

  return (
    <Section title={t('company.designTitle')} text={t('company.designText')}>
      <form onSubmit={submit} className="flex max-w-3xl flex-col gap-6 p-4 sm:p-6" noValidate>
        <FormError message={error} />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">{t('company.theme')}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">
            {Object.entries(themes).map(([key, colours]) => {
              const chosen = key === form.quotationTheme
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => setForm({ ...form, quotationTheme: key })}
                  className={`flex min-h-12 items-center gap-2.5 rounded-lg border p-2.5 text-start text-sm transition-colors ${
                    chosen ? 'border-foreground ring-2 ring-primary' : 'border-border hover:bg-muted/60'
                  }`}
                >
                  <span className="flex shrink-0 overflow-hidden rounded-md">
                    <span className="h-7 w-5" style={{ background: colours.primary }} />
                    <span className="h-7 w-2" style={{ background: colours.secondary }} />
                    <span className="h-7 w-3" style={{ background: colours.dark }} />
                  </span>
                  <span className="min-w-0 flex-1">{t(`company.themes.${key}` as 'company.themes.emerald')}</span>
                  {chosen ? <Check className="size-4 shrink-0" /> : null}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ColourField
            label={t('company.primaryColour')}
            value={form.themePrimary}
            themeValue={theme.primary}
            onChange={(themePrimary) => setForm({ ...form, themePrimary })}
          />
          <ColourField
            label={t('company.secondaryColour')}
            value={form.themeSecondary}
            themeValue={theme.secondary}
            onChange={(themeSecondary) => setForm({ ...form, themeSecondary })}
          />
        </div>

        <Label className="flex min-h-12 items-start gap-2.5 font-normal">
          <Checkbox
            className="mt-0.5"
            checked={form.showCoverPage}
            onCheckedChange={(checked) => setForm({ ...form, showCoverPage: checked === true })}
          />
          <span className="flex flex-col gap-0.5">
            <span>{t('company.coverPage')}</span>
            <span className="text-xs text-muted-foreground">{t('company.coverPageHint')}</span>
          </span>
        </Label>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium">{t('company.numbersTitle')}</legend>
          <p className="text-sm text-muted-foreground">{t('company.numbersText')}</p>
          <div className="grid grid-cols-3 gap-3">
            <TextField
              label={t('company.prefix')}
              dir="ltr"
              placeholder={t('company.prefixPlaceholder')}
              value={form.quotationPrefix}
              maxLength={limits.quotationPrefix}
              onChange={(quotationPrefix) => setForm({ ...form, quotationPrefix })}
            />
            <NumberField
              label={t('company.digits')}
              rule={numbers.quotationDigits}
              value={form.quotationDigits}
              onChange={(quotationDigits) => setForm({ ...form, quotationDigits })}
            />
            <NumberField
              label={t('company.nextNumber')}
              rule={numbers.nextQuotationNumber}
              value={form.nextQuotationNumber}
              onChange={(nextQuotationNumber) => setForm({ ...form, nextQuotationNumber })}
            />
          </div>
          <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
            {t('company.numberExample', { example })}
            <span className="block text-xs text-muted-foreground">{t('company.numbersHint')}</span>
          </p>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-medium">{t('company.defaultsTitle')}</legend>
          <NumberField
            className="sm:max-w-48"
            label={t('company.validDays')}
            hint={t('company.validDaysHint')}
            rule={numbers.quotationValidDays}
            value={form.quotationValidDays}
            onChange={(quotationValidDays) => setForm({ ...form, quotationValidDays })}
          />
        </fieldset>

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <Button type="button" variant="ghost" className={`${BIG} sm:w-fit`} disabled={previewing} onClick={preview}>
              {previewing ? <Loader2 className="animate-spin" /> : <Eye />}
              {t('company.preview')}
            </Button>
            <p className="text-xs text-muted-foreground">{dirty ? t('company.previewUnsaved') : t('company.previewHint')}</p>
          </div>
          <FormActions>
            <DiscardButton dirty={dirty} saving={saving} onClick={discard} />
            <SaveButton saving={saving} dirty={dirty} />
          </FormActions>
        </div>
      </form>
    </Section>
  )
}

/** A colour picker; empty means "the theme's colour". */
function ColourField({
  label,
  value,
  themeValue,
  onChange,
}: {
  label: string
  value: string
  themeValue: string
  onChange: (value: string) => void
}) {
  const shown = value || themeValue
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <label className="flex h-12 flex-1 cursor-pointer items-center gap-2.5 rounded-md border border-input px-2.5 md:h-9">
          <input
            type="color"
            value={shown}
            onChange={(e) => onChange(e.target.value)}
            className="size-7 cursor-pointer rounded border-0 bg-transparent p-0 md:size-6"
            aria-label={label}
          />
          <span dir="ltr" className="font-mono text-sm uppercase">
            {shown}
          </span>
          {!value ? <span className="text-xs text-muted-foreground">{t('company.themeColour')}</span> : null}
        </label>
        {value ? (
          <Button type="button" variant="ghost" className="h-12 text-xs md:h-9" onClick={() => onChange('')}>
            {t('company.resetColour')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
