import { useState } from 'react'
import { CityField } from '@/components/company-location-fields'
import { FormDialog, NumberField, PhoneField, SelectField, TextAreaField, TextField } from '@/components/form-fields'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { formatPhone } from '@/lib/format'
import {
  CATEGORY,
  PROJECT_STATUS,
  UNIT,
  useCompany,
  type Client,
  type Product,
  type ProductCategory,
  type ProductUnit,
  type Project,
} from '@/lib/sales'
import { emailProblem } from '@/lib/validation'

const { limits, numbers } = appConfig
const optional = (label: string) => t('common.optional', { label })

interface DialogProps<T> {
  onSaved: (saved: T) => void
  onClose: () => void
}

/** Adds a client, or edits the one given. */
export function ClientDialog({ client, onSaved, onClose }: DialogProps<Client> & { client?: Client }) {
  const { base } = useCompany()
  const [form, setForm] = useState({
    name: client?.name ?? '',
    phone: client?.phone ? formatPhone(client.phone) : '',
    email: client?.email ?? '',
    address: client?.address ?? '',
    city: client?.city ?? '',
    notes: client?.notes ?? '',
  })
  // The number the user was warned about; saving again keeps it anyway.
  const [warnedPhone, setWarnedPhone] = useState<string | null>(null)
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value })
  const warned = warnedPhone !== null && warnedPhone === form.phone

  async function save() {
    if (!form.name.trim()) throw new Error(t('validation.clientName'))
    if (form.email.trim()) {
      const problem = emailProblem(form.email)
      if (problem) throw new Error(problem)
    }
    try {
      onSaved(
        await api<Client>(client ? `${base}/customers/${client.id}` : `${base}/customers`, {
          method: client ? 'PUT' : 'POST',
          body: { ...form, allowSamePhone: warned, ...(client ? { version: client.version } : {}) },
        }),
      )
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SAME_PHONE') {
        setWarnedPhone(form.phone)
        throw new Error(t('clients.samePhone', { message: err.message }), { cause: err })
      }
      throw err
    }
  }

  return (
    <FormDialog
      title={client ? t('clients.edit') : t('clients.add')}
      submitLabel={warned ? t('clients.saveAnyway') : client ? t('common.save') : t('clients.add')}
      onSubmit={save}
      onClose={onClose}
    >
      <TextField label={t('fields.name')} value={form.name} onChange={set('name')} maxLength={limits.name} autoComplete="off" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PhoneField
          label={t('fields.phone')}
          placeholder={t('fields.phonePlaceholder')}
          value={form.phone}
          onChange={set('phone')}
          maxLength={limits.phone}
        />
        <TextField
          label={optional(t('fields.email'))}
          type="email"
          dir="ltr"
          value={form.email}
          onChange={set('email')}
          maxLength={limits.email}
          autoComplete="off"
        />
      </div>
      <TextField
        label={t('fields.address')}
        value={form.address}
        onChange={set('address')}
        maxLength={limits.address}
        autoComplete="off"
      />
      <CityField value={form.city} onChange={set('city')} />
      <TextAreaField label={optional(t('fields.notes'))} value={form.notes} onChange={set('notes')} maxLength={limits.notes} />
    </FormDialog>
  )
}

/** Adds a project to a client, or edits the one given. */
export function ProjectDialog({
  project,
  customerId,
  onSaved,
  onClose,
}: DialogProps<Project> & { project?: Project; customerId: string }) {
  const { base } = useCompany()
  const [form, setForm] = useState({
    name: project?.name ?? '',
    systemSizeKw: project?.systemSizeKw ?? '',
    address: project?.address ?? '',
    notes: project?.notes ?? '',
  })
  const [status, setStatus] = useState(project?.status ?? 'NEW')
  const set = (key: keyof typeof form) => (value: string) => setForm({ ...form, [key]: value })

  async function save() {
    if (!form.name.trim()) throw new Error(t('validation.projectName'))
    onSaved(
      project
        ? await api<Project>(`${base}/projects/${project.id}`, {
            method: 'PUT',
            body: { ...form, status, version: project.version },
          })
        : await api<Project>(`${base}/projects`, { body: { ...form, customerId } }),
    )
  }

  return (
    <FormDialog
      title={project ? t('projects.edit') : t('projects.add')}
      description={t('projects.dialogText')}
      submitLabel={project ? t('common.save') : t('projects.add')}
      onSubmit={save}
      onClose={onClose}
    >
      <TextField
        label={t('projects.name')}
        placeholder={t('projects.namePlaceholder')}
        value={form.name}
        onChange={set('name')}
        maxLength={limits.name}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <NumberField
          label={optional(t('projects.size'))}
          placeholder={t('projects.sizePlaceholder')}
          rule={numbers.systemSizeKw}
          value={form.systemSizeKw}
          onChange={set('systemSizeKw')}
        />
        {project ? (
          <SelectField label={t('projects.status')} value={status} options={PROJECT_STATUS} onChange={setStatus} />
        ) : null}
      </div>
      <TextField
        label={optional(t('projects.address'))}
        hint={t('projects.addressHint')}
        value={form.address}
        onChange={set('address')}
        maxLength={limits.address}
      />
      <TextAreaField label={optional(t('fields.notes'))} value={form.notes} onChange={set('notes')} maxLength={limits.notes} />
    </FormDialog>
  )
}

/** Adds a product, or edits the one given. */
export function ProductDialog({ product, onSaved, onClose }: DialogProps<Product> & { product?: Product }) {
  const { base } = useCompany()
  const [form, setForm] = useState({
    code: product?.code ?? '',
    name: product?.name ?? '',
    category: product?.category ?? ('PANEL' as ProductCategory),
    unit: product?.unit ?? ('PIECE' as ProductUnit),
    unitPrice: product?.unitPrice ?? '',
    description: product?.description ?? '',
  })
  const [active, setActive] = useState(product?.active ?? true)

  async function save() {
    if (!form.name.trim()) throw new Error(t('validation.productName'))
    if (!form.code.trim()) throw new Error(t('validation.productCode'))
    if (!form.unitPrice) throw new Error(t('validation.price'))
    onSaved(
      product
        ? await api<Product>(`${base}/products/${product.id}`, {
            method: 'PUT',
            body: { ...form, active, version: product.version },
          })
        : await api<Product>(`${base}/products`, { body: form }),
    )
  }

  return (
    <FormDialog
      title={product ? t('products.edit') : t('products.add')}
      description={product ? t('products.editText') : undefined}
      submitLabel={product ? t('common.save') : t('products.add')}
      onSubmit={save}
      onClose={onClose}
    >
      <TextField
        label={t('products.name')}
        placeholder={t('products.namePlaceholder')}
        value={form.name}
        onChange={(name) => setForm({ ...form, name })}
        maxLength={limits.productName}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label={t('products.code')}
          placeholder={t('products.codePlaceholder')}
          dir="ltr"
          value={form.code}
          onChange={(code) => setForm({ ...form, code: code.toUpperCase() })}
          maxLength={limits.productCode}
          autoCapitalize="characters"
        />
        <SelectField
          label={t('products.category')}
          value={form.category}
          options={CATEGORY}
          onChange={(category) => setForm({ ...form, category })}
        />
        <NumberField
          label={t('products.price')}
          placeholder={t('products.pricePlaceholder')}
          rule={numbers.price}
          value={form.unitPrice}
          onChange={(unitPrice) => setForm({ ...form, unitPrice })}
        />
        <SelectField label={t('products.unit')} value={form.unit} options={UNIT} onChange={(unit) => setForm({ ...form, unit })} />
      </div>
      <TextAreaField
        label={optional(t('products.description'))}
        hint={t('products.descriptionHint')}
        placeholder={t('products.descriptionPlaceholder')}
        value={form.description}
        maxLength={limits.productDescription}
        onChange={(description) => setForm({ ...form, description })}
      />
      {product ? (
        <Label className="flex min-h-12 items-center gap-2.5 font-normal">
          <Checkbox checked={active} onCheckedChange={(checked) => setActive(checked === true)} />
          {t('products.active')}
        </Label>
      ) : null}
    </FormDialog>
  )
}
