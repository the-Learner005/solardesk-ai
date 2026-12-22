import {
  AudioLines,
  Building2,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Package,
  Receipt,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { appConfig, type Feature } from '@/config/app-config'
import type { MessageKey } from '@/i18n'
import type { MemberRole } from '@/lib/api'

export interface NavItem {
  key: 'dashboard' | Feature
  label: MessageKey
  /** Shorter name for the phone tab bar. */
  shortLabel?: MessageKey
  icon: LucideIcon
  /** No path yet = shown as "Soon". */
  path?: string
  /** Who sees it. Not given = everyone in the company. */
  roles?: MemberRole[]
}

const STAFF: MemberRole[] = ['SUPER_ADMIN', 'ADMIN', 'MEMBER']

const ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'nav.dashboard', shortLabel: 'nav.home', icon: LayoutDashboard, path: '/' },
  { key: 'assistant', label: 'nav.assistant', shortLabel: 'nav.assistantShort', icon: AudioLines, path: '/assistant', roles: STAFF },
  { key: 'clients', label: 'nav.clients', icon: UserRound, path: '/clients', roles: STAFF },
  { key: 'projects', label: 'nav.projects', icon: FolderKanban, path: '/projects', roles: STAFF },
  { key: 'quotations', label: 'nav.quotations', shortLabel: 'nav.quotationsShort', icon: FileText, path: '/quotations', roles: STAFF },
  { key: 'invoices', label: 'nav.invoices', icon: Receipt, roles: STAFF },
  { key: 'products', label: 'nav.products', icon: Package, path: '/products', roles: STAFF },
  { key: 'team', label: 'nav.team', icon: Users, path: '/team' },
  { key: 'company', label: 'nav.company', icon: Building2, path: '/company', roles: ['SUPER_ADMIN'] },
]

/** The menu for this role, with switched-off features removed (config/app-config.ts). */
export function navigation(role: MemberRole): NavItem[] {
  return ITEMS.filter(
    (item) =>
      (item.key === 'dashboard' || appConfig.features[item.key]) && (!item.roles || item.roles.includes(role)),
  )
}

/** The pages on the phone tab bar, in the order set in the config. */
export function phoneTabs(role: MemberRole): NavItem[] {
  const allowed = navigation(role).filter((item) => item.path)
  return appConfig.phoneTabs.flatMap((key) => allowed.filter((item) => item.key === key))
}

/** "/clients/123" belongs to the Clients item. */
export function isActive(item: NavItem, pathname: string): boolean {
  if (!item.path) return false
  return item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`)
}
