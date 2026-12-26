import { appConfig } from '@/config/app-config'
import { locale, t } from '@/i18n'
import { ArrowRight, FileText, FolderKanban, Receipt, UserPlus, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { SolarScene } from '@/components/solar-scene'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { ROLE_LABELS } from '@/lib/api'
import { useSession } from '@/lib/auth-context'
import { greeting } from '@/lib/format'

export function DashboardPage() {
  const { user, activeOrganization } = useSession()
  const [now] = useState(() => new Date())
  const firstName = user.name.split(' ')[0]
  const role = activeOrganization?.role
  const canManageTeam = role === 'SUPER_ADMIN'

  return (
    <div className="flex flex-col gap-7">
      {/* The sky here matches the real time of day. */}
      <header className="relative h-60 overflow-hidden rounded-2xl">
        {appConfig.features.dashboardScene ? (
          <SolarScene hour={now.getHours() + now.getMinutes() / 60} className="absolute inset-0" />
        ) : (
          <div className="absolute inset-0 bg-linear-to-b from-[#1f3f68] via-[#5f7f9f] to-[#d9a273]" />
        )}
        <div className="absolute inset-0 bg-linear-to-b from-night/55 to-transparent to-75%" />
        <div className="relative flex flex-col gap-1 p-5 text-white sm:p-7">
          <h1 className="text-2xl font-semibold sm:text-3xl">
            {t('dashboard.greeting', { greeting: greeting(now), name: firstName })}
          </h1>
          <p className="text-sm">
            {new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}
            {' · '}
            {activeOrganization?.name}
          </p>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <Tile label={t('dashboard.company')} value={activeOrganization?.name ?? ''} note={t('dashboard.workspace')} />
        <Tile
          label={t('dashboard.yourRole')}
          value={role ? ROLE_LABELS[role] : ''}
          note={canManageTeam ? t('dashboard.youManage') : t('dashboard.setBySuperAdmin')}
          accent
        />
        <Tile label={t('dashboard.signedInAs')} value={user.email} note={t('dashboard.changeFromMenu')} small />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-foreground">{t('dashboard.getStarted')}</h2>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {canManageTeam ? (
            <ActionCard
              icon={<UserPlus />}
              title={t('dashboard.addTeam')}
              text={t('dashboard.addTeamText')}
              action={
                <Link to="/team" className={buttonVariants({ size: 'sm', className: 'h-12 md:h-7' })}>
                  {t('dashboard.openTeam')} <ArrowRight className="rtl:rotate-180" />
                </Link>
              }
            />
          ) : (
            <ActionCard
              icon={<Users />}
              title={t('dashboard.yourTeam')}
              text={t('dashboard.yourTeamText')}
              action={
                <Link to="/team" className={buttonVariants({ size: 'sm', variant: 'outline', className: 'h-12 md:h-7' })}>
                  {t('dashboard.openTeam')} <ArrowRight className="rtl:rotate-180" />
                </Link>
              }
            />
          )}
          <ActionCard
            icon={<FolderKanban />}
            title={t('dashboard.clients')}
            text={t('dashboard.clientsText')}
            action={
              <Link to="/clients" className={buttonVariants({ size: 'sm', variant: 'outline', className: 'h-12 md:h-7' })}>
                {t('dashboard.openClients')} <ArrowRight className="rtl:rotate-180" />
              </Link>
            }
          />
          <ActionCard
            icon={<FileText />}
            title={t('dashboard.quotations')}
            text={t('dashboard.quotationsText')}
            action={
              <Link to="/quotations/new" className={buttonVariants({ size: 'sm', className: 'h-12 md:h-7' })}>
                {t('dashboard.newQuotation')} <ArrowRight className="rtl:rotate-180" />
              </Link>
            }
          />
          <ActionCard
            icon={<Receipt />}
            title={t('dashboard.invoices')}
            text={t('dashboard.invoicesText')}
            soon
          />
        </div>
      </section>
    </div>
  )
}

function Tile({
  label,
  value,
  note,
  accent,
  small,
}: {
  label: string
  value: string
  note: string
  accent?: boolean
  small?: boolean
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4.5 py-4">
      <span className="text-[0.7rem] tracking-wider text-muted-foreground uppercase">{label}</span>
      <span
        className={
          'truncate font-heading font-medium ' +
          (small ? 'text-base ' : 'text-xl ') +
          (accent ? 'text-link' : 'text-foreground')
        }
      >
        {value}
      </span>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  )
}

function ActionCard({
  icon,
  title,
  text,
  action,
  soon,
}: {
  icon: ReactNode
  title: string
  text: string
  action?: ReactNode
  soon?: boolean
}) {
  return (
    <div className="flex gap-3.5 rounded-xl border border-border bg-card p-4.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-link [&_svg]:size-4.5">
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <h3 className="font-sans text-sm font-semibold text-foreground">{title}</h3>
          {soon ? (
            <Badge variant="outline" className="text-[0.65rem] font-normal text-muted-foreground">
              {t('common.comingSoon')}
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">{text}</p>
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  )
}
