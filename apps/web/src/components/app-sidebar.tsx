import {
  Check,
  ChevronsUpDown,
  FileText,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Receipt,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { CreateOrganizationDialog } from '@/components/create-organization-dialog'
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
import { ROLE_LABELS } from '@/lib/api'
import { useSession } from '@/lib/auth-context'
import { initials } from '@/lib/format'

interface NavItem {
  label: string
  icon: LucideIcon
  to?: string // no link yet = coming in a later phase
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/' },
  { label: 'Clients', icon: UserRound },
  { label: 'Projects', icon: FolderKanban },
  { label: 'Quotations', icon: FileText },
  { label: 'Invoices', icon: Receipt },
  { label: 'Products', icon: Package },
  { label: 'Team', icon: Users, to: '/team' },
]

export function AppSidebar() {
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  return (
    <Sidebar>
      <SidebarHeader className="gap-5 px-3 pt-5">
        <Logo className="px-2 text-white" />
        <OrganizationSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu className="gap-0.5">
            {NAV_ITEMS.map((item) => (
              <SidebarMenuItem key={item.label}>
                {item.to ? (
                  <SidebarMenuButton asChild isActive={pathname === item.to} className="h-9">
                    <NavLink to={item.to} end onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                ) : (
                  <SidebarMenuButton disabled className="h-9" aria-label={`${item.label} (coming soon)`}>
                    <item.icon />
                    <span>{item.label}</span>
                    <Badge variant="outline" className="ml-auto h-4.5 px-1.5 text-[0.65rem] border-sidebar-foreground/30 font-normal text-sidebar-foreground">
                      Soon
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

function OrganizationSwitcher() {
  const { organizations, activeOrganization, selectOrganization } = useSession()
  const [creating, setCreating] = useState(false)
  if (!activeOrganization) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex min-h-12 w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-2.5 py-2 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
            {initials(activeOrganization.name)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-white">{activeOrganization.name}</span>
            <span className="text-xs text-sidebar-foreground">{ROLE_LABELS[activeOrganization.role]}</span>
          </span>
          <ChevronsUpDown className="size-4 text-sidebar-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-60">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Your companies</DropdownMenuLabel>
          {organizations.map((org) => (
            <DropdownMenuItem key={org.id} onSelect={() => selectOrganization(org.id)} className="gap-2.5">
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
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)} className="gap-2.5">
            <Plus />
            New company
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateOrganizationDialog open={creating} onOpenChange={setCreating} />
    </>
  )
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { user, logout } = useSession()
  const navigate = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className={
          compact
            ? 'flex min-h-12 flex-col items-center justify-center gap-1 text-[0.7rem] text-muted-foreground outline-none focus-visible:text-foreground'
            : 'flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring'
        }
      >
        {compact ? (
          <>
            <UserRound className="size-5" />
            Account
          </>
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
      <DropdownMenuContent align={compact ? 'end' : 'start'} side="top" className="min-w-56">
        <DropdownMenuLabel className="flex flex-col">
          <span>{user.name}</span>
          <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/change-password')}>
          <KeyRound />
          Change password
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={logout} variant="destructive">
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
