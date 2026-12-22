import { Check, ChevronsUpDown, Languages, KeyRound, LogOut } from 'lucide-react'
import { useLeaveThen } from '@/lib/unsaved-changes'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { Logo } from '@/components/logo'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { languages, setLanguage, t } from '@/i18n'
import { ROLE_LABELS } from '@/lib/api'
import { useSession } from '@/lib/auth-context'
import { initials } from '@/lib/format'
import { isActive, navigation } from '@/lib/navigation'

export function AppSidebar() {
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  const { activeOrganization } = useSession()
  const items = activeOrganization ? navigation(activeOrganization.role) : []
  return (
    <Sidebar>
      <SidebarHeader className="gap-5 px-3 pt-5">
        <Logo className="px-2 text-white" />
        <OrganizationSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu className="gap-0.5">
            {items.map((item) => (
              <SidebarMenuItem key={item.key}>
                {item.path ? (
                  <SidebarMenuButton asChild isActive={isActive(item, pathname)} className="h-12 md:h-9">
                    <NavLink to={item.path} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{t(item.label)}</span>
                    </NavLink>
                  </SidebarMenuButton>
                ) : (
                  <SidebarMenuButton disabled className="h-12 md:h-9" aria-label={t('nav.comingSoonLabel', { item: t(item.label) })}>
                    <item.icon />
                    <span>{t(item.label)}</span>
                    <Badge variant="outline" className="ms-auto h-4.5 px-1.5 text-[0.65rem] border-sidebar-foreground/30 font-normal text-sidebar-foreground">
                      {t('common.soon')}
                    </Badge>
                  </SidebarMenuButton>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <UserMenu />
      </SidebarFooter>
    </Sidebar>
  )
}

/** The company being worked in. A menu only for people who belong to several. */
function OrganizationSwitcher() {
  const { organizations, activeOrganization, selectOrganization } = useSession()
  const leaveThen = useLeaveThen()
  if (!activeOrganization) return null

  const box =
    'flex min-h-12 w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-2.5 py-2 text-start'
  const current = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
        {initials(activeOrganization.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-white">{activeOrganization.name}</span>
        <span className="text-xs text-sidebar-foreground">{ROLE_LABELS[activeOrganization.role]}</span>
      </span>
    </>
  )
  if (organizations.length === 1) return <div className={box}>{current}</div>

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={`${box} outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring`}>
        {current}
        <ChevronsUpDown className="size-4 text-sidebar-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-60">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t('common.yourCompanies')}</DropdownMenuLabel>
        {organizations.map((org) => (
          <DropdownMenuItem
            key={org.id}
            // Leave the page first (it may ask about unsaved changes), then switch.
            onSelect={() => leaveThen('/', () => selectOrganization(org.id))}
            className="gap-2.5"
          >
            <span className="flex size-6 items-center justify-center rounded bg-secondary text-[0.65rem] font-semibold">
              {initials(org.name)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{org.name}</span>
              <span className="text-xs text-muted-foreground">{ROLE_LABELS[org.role]}</span>
            </span>
            {org.id === activeOrganization.id ? <Check className="text-link" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { user, logout } = useSession()
  const navigate = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('common.accountMenu')}
        className={
          compact
            ? 'flex size-12 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring'
            : 'flex w-full items-center gap-2.5 rounded-lg p-1.5 text-start outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring'
        }
      >
        {compact ? (
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initials(user.name)}
          </span>
        ) : (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {initials(user.name)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-white">{user.name}</span>
              <span className="truncate text-xs text-sidebar-foreground">{user.email}</span>
            </span>
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? 'end' : 'start'} side={compact ? 'bottom' : 'top'} className="min-w-56">
        <DropdownMenuLabel className="flex flex-col">
          <span>{user.name}</span>
          <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/change-password')}>
          <KeyRound />
          {t('common.changePassword')}
        </DropdownMenuItem>
        {languages().length > 1
          ? languages().map((language) => (
              <DropdownMenuItem key={language.code} onSelect={() => setLanguage(language.code)}>
                <Languages />
                {language.name}
              </DropdownMenuItem>
            ))
          : null}
        <DropdownMenuItem onSelect={logout} variant="destructive">
          <LogOut />
          {t('common.logOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
