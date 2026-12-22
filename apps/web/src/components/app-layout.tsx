import { Menu } from 'lucide-react'
import { LeaveGuard } from '@/components/leave-guard'
import { NavLink, Outlet, useLocation } from 'react-router'
import { AppSidebar, UserMenu } from '@/components/app-sidebar'
import { Logo } from '@/components/logo'
import { SidebarInset, SidebarProvider, useSidebar } from '@/components/ui/sidebar'
import { t } from '@/i18n'
import { useSession } from '@/lib/auth-context'
import { appConfig } from '@/config/app-config'
import { isActive, phoneTabs, type NavItem } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import { NoOrganizationPage } from '@/pages/no-organization-page'

/** The logged-in frame: sidebar on desktop, top bar + bottom tabs on phones. */
export function AppLayout() {
  const { activeOrganization } = useSession()
  if (!activeOrganization) return <NoOrganizationPage />

  return (
    <LeaveGuard>
      <SidebarProvider>
        <AppSidebar />
        {/* min-w-0 lets the content shrink to the phone width instead of being pushed wider by tables */}
        <SidebarInset className="min-w-0 print:bg-white">
          <MobileTopBar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-8 sm:pt-7 md:pb-10 print:max-w-none print:p-0">
            {/* key: switching company reloads the page's data */}
            <Outlet key={activeOrganization.id} />
          </main>
          <MobileTabBar />
        </SidebarInset>
      </SidebarProvider>
    </LeaveGuard>
  )
}

function MobileTopBar() {
  const { setOpenMobile } = useSidebar()
  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden print:hidden">
      <Logo />
      <div className="flex items-center">
        <UserMenu compact />
        <button
          type="button"
          aria-label={t('common.openMenu')}
          onClick={() => setOpenMobile(true)}
          className="flex size-12 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Menu className="size-5" />
        </button>
      </div>
    </header>
  )
}

function MobileTabBar() {
  const { activeOrganization } = useSession()
  const { pathname } = useLocation()
  const tabs = activeOrganization ? phoneTabs(activeOrganization.role) : []
  return (
    <nav
      aria-label={t('common.mainMenu')}
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-20 grid border-t border-border bg-card/95 px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden print:hidden"
    >
      {tabs.map((item) =>
        item.key === appConfig.phoneMainTab ? (
          <MainTab key={item.key} item={item} active={isActive(item, pathname)} />
        ) : (
          <NavLink
            key={item.key}
            to={item.path ?? '/'}
            className={cn(
              'flex min-h-12 flex-col items-center justify-center gap-1 text-[0.7rem]',
              isActive(item, pathname) ? 'font-medium text-link' : 'text-muted-foreground',
            )}
          >
            <item.icon className="size-5" />
            <span className="max-w-full truncate">{t(item.shortLabel ?? item.label)}</span>
          </NavLink>
        ),
      )}
    </nav>
  )
}

/** The big round button in the middle of the phone tab bar (the assistant). */
function MainTab({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <NavLink
      to={item.path ?? '/'}
      aria-label={t(item.label)}
      className="group flex min-h-12 flex-col items-center justify-end gap-1 text-[0.7rem] outline-none"
    >
      <span
        className={cn(
          'assistant-orb -mt-7 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-card transition-transform group-active:scale-95 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring',
          active && 'ring-primary/30',
        )}
      >
        <item.icon className="size-6" />
      </span>
      <span className={cn('max-w-full truncate', active ? 'font-medium text-link' : 'text-muted-foreground')}>
        {t(item.shortLabel ?? item.label)}
      </span>
    </NavLink>
  )
}
