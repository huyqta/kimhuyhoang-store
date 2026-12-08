import type { CurrentUser } from '@kimhuyhoang/shared'
import {
  ArrowLeftRight,
  ChartColumn,
  History,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react'
import { t } from '../../i18n/vi'

/** Vai trò theo bảng màn hình ở docs/spec/05-man-hinh.md. Chỉ để dễ dùng; quyền thật nằm ở API. */
const NAV_ITEMS = [
  { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, adminOnly: false },
  { href: '/products', label: t.nav.products, icon: Package, adminOnly: false },
  { href: '/stores', label: t.nav.stores, icon: Store, adminOnly: true },
  { href: '/inventory-docs', label: t.nav.inventoryDocs, icon: ArrowLeftRight, adminOnly: true },
  { href: '/pos', label: t.nav.pos, icon: ShoppingCart, adminOnly: false },
  { href: '/sales', label: t.nav.sales, icon: History, adminOnly: false },
  { href: '/customers', label: t.nav.customers, icon: Users, adminOnly: false },
  { href: '/reports', label: t.nav.reports, icon: ChartColumn, adminOnly: true },
  { href: '/settings', label: t.nav.settings, icon: Settings, adminOnly: true },
]

export const ACCOUNT_PATH = '/account'

export const navFor = (role: CurrentUser['role']) =>
  NAV_ITEMS.filter((item) => role === 'ADMIN' || !item.adminOnly)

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
