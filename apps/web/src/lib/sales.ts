// Clients, projects, products and quotations as the API sends them.
// Money and quantities are text ("443200.5"), so nothing is rounded on the way.

import { t } from '@/i18n'
import { useSession } from '@/lib/auth-context'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export type ImageKind = 'logo' | 'cover' | 'stamp'
export const IMAGE_KINDS: ImageKind[] = ['logo', 'cover', 'stamp']

export interface Company {
  id: string
  name: string
  phone: string | null
  phone2: string | null
  email: string | null
  website: string | null
  address: string | null
  city: string | null
  branchAddress: string | null
  quotationTerms: string | null
  quotationPrefix: string
  quotationDigits: number
  /** "Valid until" of a new quotation, in days after its date. */
  quotationValidDays: number
  nextQuotationNumber: number
  quotationTheme: string
  themePrimary: string | null
  themeSecondary: string | null
  showCoverPage: boolean
  /** A version per image (changes on each upload), or null when there is none. */
  images: Record<ImageKind, string | null>
}

/** Ready-made quotation themes, from the API. */
export type QuotationThemes = Record<string, { primary: string; secondary: string; dark: string }>

interface CreatedBy {
  createdAt: string
  createdBy: { user: { name: string } } | null
}

export interface ClientRow {
  id: string
  name: string
  phone: string | null
  city: string | null
  _count: { projects: number }
}

export interface Client extends CreatedBy {
  id: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  notes: string | null
  version: number
}

export type ProjectStatus = 'NEW' | 'QUOTED' | 'WON' | 'INSTALLED' | 'LOST'

export interface ProjectRow {
  id: string
  name: string
  systemSizeKw: string | null
  status: ProjectStatus
  customer: { id: string; name: string; city: string | null }
}

export interface Project extends CreatedBy {
  id: string
  name: string
  systemSizeKw: string | null
  address: string | null
  status: ProjectStatus
  notes: string | null
  version: number
  customer: { id: string; name: string; phone: string | null; address: string | null; city: string | null }
}

export type ProductCategory = 'PANEL' | 'INVERTER' | 'BATTERY' | 'STRUCTURE' | 'ACCESSORY' | 'SERVICE' | 'OTHER'
export type ProductUnit = 'PIECE' | 'SET' | 'JOB' | 'METER' | 'FOOT' | 'WATT' | 'KILOWATT'

export interface Product {
  id: string
  code: string
  name: string
  description: string | null
  category: ProductCategory
  unit: ProductUnit
  unitPrice: string
  active: boolean
  version: number
}

export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED'

export interface QuotationRow {
  id: string
  number: number
  /** The number as printed, e.g. "QO-002640". */
  reference: string
  status: QuotationStatus
  issueDate: string
  validUntil: string
  customerName: string
  total: string
  project: { id: string; name: string }
}

export interface QuotationItem {
  id: string
  productId: string | null
  code: string | null
  description: string
  memo: string | null
  unit: ProductUnit
  quantity: string
  unitPrice: string
  lineTotal: string
}

export interface Quotation extends Omit<QuotationRow, 'project'>, CreatedBy {
  customerPhone: string | null
  customerEmail: string | null
  customerAddress: string | null
  notes: string | null
  terms: string | null
  subtotal: string
  discount: string
  taxPercent: string
  taxAmount: string
  version: number
  project: {
    id: string
    name: string
    systemSizeKw: string | null
    customer: { id: string; name: string }
  }
  items: QuotationItem[]
}

const PROJECT_STATUSES: ProjectStatus[] = ['NEW', 'QUOTED', 'WON', 'INSTALLED', 'LOST']
const QUOTATION_STATUSES: QuotationStatus[] = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED']
const CATEGORIES: ProductCategory[] = ['PANEL', 'INVERTER', 'BATTERY', 'STRUCTURE', 'ACCESSORY', 'SERVICE', 'OTHER']
const UNITS: ProductUnit[] = ['PIECE', 'SET', 'JOB', 'METER', 'FOOT', 'WATT', 'KILOWATT']

/** Key -> words in the chosen language, in a fixed order (for menus and filters). */
function labels<K extends string>(keys: K[], word: (key: K) => string): Record<K, string> {
  return Object.fromEntries(keys.map((key) => [key, word(key)])) as Record<K, string>
}

export const PROJECT_STATUS = labels(PROJECT_STATUSES, (s) => t(`projects.statuses.${s}`))
export const QUOTATION_STATUS = labels(QUOTATION_STATUSES, (s) => t(`quotations.statuses.${s}`))
export const CATEGORY = labels(CATEGORIES, (c) => t(`products.categories.${c}`))
export const UNIT = labels(UNITS, (u) => t(`products.units.${u}`))

/** 2640 -> "QO-002640" in the company's format (Company page). */
export function formatReference(number: number, company: Pick<Company, 'quotationPrefix' | 'quotationDigits'>): string {
  return company.quotationPrefix + String(number).padStart(company.quotationDigits, '0')
}

export function isExpired(quotation: { status: QuotationStatus; validUntil: string }): boolean {
  return quotation.status === 'SENT' && quotation.validUntil < today()
}

/** A calendar day on this device, like "2026-12-21". */
export function today(plusDays = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + plusDays)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** The company being worked in. These only hide buttons; the API decides. */
export function useCompany() {
  const { activeOrganization } = useSession()
  if (!activeOrganization) throw new Error('useCompany used without a company')
  const { id, role } = activeOrganization
  return {
    base: `/organizations/${id}`,
    isStaff: role !== 'CLIENT',
    canManageProducts: role === 'SUPER_ADMIN' || role === 'ADMIN',
    canManageCompany: role === 'SUPER_ADMIN',
  }
}

/** Clients › the client › the project: the way to anything inside a project. */
export function projectCrumbs(project: { id: string; name: string; customer: { id: string; name: string } }): { to: string; label: string }[] {
  return [
    { to: '/clients', label: t('clients.title') },
    { to: `/clients/${project.customer.id}`, label: project.customer.name },
    { to: `/projects/${project.id}`, label: project.name },
  ]
}
