import { ArrowLeft, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { FormError } from '@/components/form-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'
import {
  isExpired,
  PROJECT_STATUS,
  QUOTATION_STATUS,
  type Page,
  type ProjectStatus,
  type QuotationStatus,
} from '@/lib/sales'
import { cn } from '@/lib/utils'

export interface Crumb {
  to: string
  label: string
}

/**
 * Title, breadcrumbs and the page's buttons.
 * crumbs: the pages above this one (Dashboard is added in front). On phones
 * only a "back" link to the nearest one is shown, to save space.
 */
export function PageHeader({
  title,
  text,
  crumbs = [],
  badge,
  children,
}: {
  title: string
  text?: ReactNode
  crumbs?: Crumb[]
  badge?: ReactNode
  children?: ReactNode
}) {
  const trail: Crumb[] = [{ to: '/', label: t('nav.dashboard') }, ...crumbs]
  const parent = trail[trail.length - 1]
  return (
    <header className="flex flex-col gap-2 print:hidden">
      <nav aria-label={t('common.breadcrumbs')}>
        {/* Phones: one step back. */}
        <Link
          to={parent.to}
          className="-ms-1 flex min-h-12 w-fit items-center gap-1 px-1 text-sm text-link hover:underline sm:hidden"
        >
          <ArrowLeft className="size-4 shrink-0 rtl:rotate-180" />
          {parent.label}
        </Link>
        {/* Wider screens: the whole way here. */}
        <ol className="hidden flex-wrap items-center gap-1 text-sm text-muted-foreground sm:flex">
          {trail.map((crumb) => (
            <li key={crumb.to} className="flex min-w-0 items-center gap-1">
              <Link to={crumb.to} className="max-w-56 truncate rounded px-0.5 text-link hover:underline">
                {crumb.label}
              </Link>
              <ChevronRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden />
            </li>
          ))}
          <li aria-current="page" className="max-w-72 truncate px-0.5 text-foreground">
            {title}
          </li>
        </ol>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="min-w-0 text-[1.45rem] font-semibold break-words text-foreground">{title}</h1>
            {badge}
          </div>
          {text ? <p className="text-sm text-muted-foreground">{text}</p> : null}
        </div>
        {children ? (
          <div className="flex w-full flex-wrap gap-2 *:flex-1 sm:w-auto sm:*:flex-none">{children}</div>
        ) : null}
      </div>
    </header>
  )
}

/**
 * The buttons at the end of a form, always in the same order: the way out
 * (Cancel or Discard) first, Save last. On phones Save is on top, full width.
 */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      {title ? (
        <h2 className="border-b border-border px-4 py-3.5 font-sans text-sm font-semibold text-foreground">{title}</h2>
      ) : null}
      {children}
    </section>
  )
}

/** Label and value pairs. Empty values are left out. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
      {items
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm break-words whitespace-pre-line text-foreground">{value}</dd>
          </div>
        ))}
    </dl>
  )
}

/** Waits until typing stops, so not every letter is a request. */
export function SearchBox({
  value,
  onSearch,
  label,
}: {
  value: string
  onSearch: (text: string) => void
  label: string
}) {
  const [text, setText] = useState(value)
  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(() => onSearch(text.trim()), appConfig.searchDelayMs)
    return () => clearTimeout(timer)
  }, [text, value, onSearch])
  return (
    <div className="relative min-w-0">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        maxLength={appConfig.limits.search}
        className="h-12 bg-card ps-9 md:h-9"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  )
}

export function FilterChips({
  value,
  options,
  onChange,
}: {
  value: string
  options: Record<string, string>
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('common.filter')}>
      {[['', t('common.all')], ...Object.entries(options)].map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'min-h-12 rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8 md:px-3',
            value === key
              ? 'border-transparent bg-foreground text-card'
              : 'border-border bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Any list: loading, error, empty, rows and page buttons. */
export function ListPanel<T extends { id: string }>({
  data,
  error,
  empty,
  row,
  onPage,
  title,
}: {
  data: Page<T> | undefined
  error: string | null
  empty: ReactNode
  row: (item: T) => ReactNode
  onPage: (page: number) => void
  title?: string
}) {
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  return (
    <Panel title={title}>
      <FormError message={error} />
      {!data && !error ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="m-4 h-10" />) : null}
      {data?.items.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{empty}</p>
      ) : null}
      <ul className="divide-y divide-border">
        {data?.items.map((item) => (
          <li key={item.id}>{row(item)}</li>
        ))}
      </ul>
      {data && (pages > 1 || data.page > 1) ? (
        <div className="flex items-center justify-between border-t border-border px-4 py-2 text-sm text-muted-foreground">
          <Button
            type="button"
            variant="outline"
            className="h-12 md:h-9"
            disabled={data.page <= 1}
            onClick={() => onPage(data.page - 1)}
          >
            <ChevronLeft className="rtl:rotate-180" /> {t('common.previous')}
          </Button>
          <span className="tabular-nums">{t('common.pageOf', { page: data.page, pages })}</span>
          <Button
            type="button"
            variant="outline"
            className="h-12 md:h-9"
            disabled={data.page >= pages}
            onClick={() => onPage(data.page + 1)}
          >
            {t('common.next')} <ChevronRight className="rtl:rotate-180" />
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}

/** One tappable list row: main text on one side, details on the other. */
export function RowLink({
  to,
  title,
  text,
  right,
}: {
  to: string
  title: string
  text?: ReactNode
  right?: ReactNode
}) {
  return (
    <Link
      to={to}
      className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:bg-muted"
    >
      <RowText title={title} text={text} />
      <span className="flex shrink-0 flex-col items-end gap-1 text-sm">{right}</span>
    </Link>
  )
}

export function RowText({ title, text }: { title: string; text?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 text-start">
      <span className="truncate text-sm font-medium text-foreground">{title}</span>
      {text ? <span className="truncate text-xs text-muted-foreground">{text}</span> : null}
    </span>
  )
}

const TONE = {
  plain: 'border-transparent bg-secondary text-foreground',
  waiting: 'border-transparent bg-link/12 text-link',
  good: 'border-transparent bg-success/12 text-success',
  sun: 'border-transparent bg-primary/30 text-foreground',
  bad: 'border-transparent bg-destructive/10 text-destructive',
}

const PROJECT_TONE: Record<ProjectStatus, string> = {
  NEW: TONE.sun,
  QUOTED: TONE.waiting,
  WON: TONE.good,
  INSTALLED: TONE.plain,
  LOST: TONE.bad,
}

const QUOTATION_TONE: Record<QuotationStatus, string> = {
  DRAFT: TONE.plain,
  SENT: TONE.waiting,
  ACCEPTED: TONE.good,
  REJECTED: TONE.bad,
}

export function ProjectBadge({ status }: { status: ProjectStatus }) {
  return (
    <Badge variant="outline" className={PROJECT_TONE[status]}>
      {PROJECT_STATUS[status]}
    </Badge>
  )
}

export function QuotationBadge({ quotation }: { quotation: { status: QuotationStatus; validUntil: string } }) {
  const expired = isExpired(quotation)
  return (
    <Badge variant="outline" className={expired ? TONE.sun : QUOTATION_TONE[quotation.status]}>
      {expired ? t('quotations.expired') : QUOTATION_STATUS[quotation.status]}
    </Badge>
  )
}

/** While one record loads, or when it cannot be opened. */
export function LoadingOrError({ error }: { error: string | null }) {
  return error ? <FormError message={error} /> : <Skeleton className="h-64 w-full rounded-xl" />
}
