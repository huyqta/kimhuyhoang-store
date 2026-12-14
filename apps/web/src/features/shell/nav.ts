import type { CurrentUser } from '@kimhuyhoang/shared'
import {
  ArrowLeftRight,
  BookOpen,
  ChartColumn,
  History,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { t } from '../../i18n/vi'

type NavGroup = keyof typeof t.nav.groups

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  adminOnly: boolean
  group: NavGroup
}

/** Vai trò theo bảng màn hình ở docs/spec/05-man-hinh.md. Chỉ để dễ dùng; quyền thật nằm ở API. */
const NAV_ITEMS: NavItem[] = [
  { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, adminOnly: false, group: 'overview' },
  {
    href: '/getting-started',
    label: t.nav.gettingStarted,
    icon: BookOpen,
    adminOnly: false,
    group: 'overview',
  },
  { href: '/pos', label: t.nav.pos, icon: ShoppingCart, adminOnly: false, group: 'sales' },
  { href: '/sales', label: t.nav.sales, icon: History, adminOnly: false, group: 'sales' },
  { href: '/customers', label: t.nav.customers, icon: Users, adminOnly: false, group: 'sales' },
  { href: '/products', label: t.nav.products, icon: Package, adminOnly: false, group: 'inventory' },
  {
    href: '/inventory-docs',
    label: t.nav.inventoryDocs,
    icon: ArrowLeftRight,
    adminOnly: true,
    group: 'inventory',
  },
  // F7: nhân viên xem được tồn kho của cửa hàng mình; báo cáo cần giá vốn tự chặn theo vai trò.
  { href: '/reports', label: t.nav.reports, icon: ChartColumn, adminOnly: false, group: 'inventory' },
  { href: '/stores', label: t.nav.stores, icon: Store, adminOnly: true, group: 'admin' },
  { href: '/settings', label: t.nav.settings, icon: Settings, adminOnly: true, group: 'admin' },
]

export const ACCOUNT_PATH = '/account'

export const navFor = (role: CurrentUser['role']): NavItem[] =>
  NAV_ITEMS.filter((item) => role === 'ADMIN' || !item.adminOnly)

/** Menu chia nhóm theo nghiệp vụ; nhóm không còn mục nào (theo vai trò) thì bỏ. */
export const navGroupsFor = (role: CurrentUser['role']) =>
  (Object.keys(t.nav.groups) as NavGroup[])
    .map((group) => ({
      group,
      label: t.nav.groups[group],
      items: navFor(role).filter((item) => item.group === group),
    }))
    .filter(({ items }) => items.length > 0)

/** `trailingSlash: true` làm đường dẫn có dấu `/` cuối; bỏ đi để so với `href`. */
export const normalizePath = (pathname: string) => pathname.replace(/(?<=.)\/$/, '')

/** Mục chứa trang đang mở, kể cả trang con như `/inventory-docs/detail`. */
export const isWithin = (path: string, href: string) =>
  path === href || (href !== '/' && path.startsWith(`${href}/`))

/** Trang cần đăng nhập và có khung ứng dụng; còn lại (đăng nhập, 404) hiển thị trần. */
export const isAppPath = (path: string) =>
  // Trang tài khoản mở từ tên người dùng ở góc trên, không nằm trong menu.
  path === ACCOUNT_PATH || NAV_ITEMS.some((item) => isWithin(path, item.href))

export const canOpen = (role: CurrentUser['role'], path: string) =>
  role === 'ADMIN' || !NAV_ITEMS.some((item) => item.adminOnly && isWithin(path, item.href))
