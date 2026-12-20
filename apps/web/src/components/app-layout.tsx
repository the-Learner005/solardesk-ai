import { FolderKanban, LayoutDashboard, Menu, Users } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { AppSidebar, UserMenu } from '@/components/app-sidebar'
import { Logo } from '@/components/logo'
import { SidebarInset, SidebarProvider, useSidebar } from '@/components/ui/sidebar'
import { useSession } from '@/lib/auth-context'
import { cn } from '@/lib/utils'
import { NoOrganizationPage } from '@/pages/no-organization-page'

/** The logged-in frame: sidebar on desktop, top bar + bottom tabs on phones. */
export function AppLayout() {
  const { activeOrganization } = useSession()
  if (!activeOrganization) return <NoOrganizationPage />

  return (
    <SidebarProvider>
      <AppSidebar />
      {/* min-w-0 lets the content shrink to the phone width instead of being pushed wider by tables */}
      <SidebarInset className="min-w-0">
        <MobileTopBar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-8 sm:pt-7 md:pb-10">
          {/* key: switching company reloads the page's data */}
          <Outlet key={activeOrganization.id} />
        </main>
        <MobileTabBar />
      </SidebarInset>
    </SidebarProvider>
  )
}

function MobileTopBar() {
  const { setOpenMobile } = useSidebar()
  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden">
      <Logo />
      <button
        type="button"
        aria-label="Open menu"
        onClick={() => setOpenMobile(true)}
        className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Menu className="size-5" />
      </button>
    </header>
  )
}

function MobileTabBar() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex min-h-12 flex-col items-center justify-center gap-1 text-[0.7rem]',
      isActive ? 'font-medium text-link' : 'text-muted-foreground',
    )
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-card/95 px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
    >
      <NavLink to="/" end className={tab}>
        <LayoutDashboard className="size-5" />
        Home
      </NavLink>
      <span className="flex min-h-12 flex-col items-center justify-center gap-1 text-[0.7rem] text-muted-foreground/50" aria-disabled="true">
        <FolderKanban className="size-5" />
        Projects
      </span>
      <NavLink to="/team" className={tab}>
        <Users className="size-5" />
        Team
      </NavLink>
      <UserMenu compact />
    </nav>
  )
}
