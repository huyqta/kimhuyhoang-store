import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore, submitLogin } from './session'

const LOGIN_URL = /\/login\/$/

// Thứ tự theo nhóm nghiệp vụ trong features/shell/nav.ts.
const ADMIN_MENU = [
  t.nav.dashboard,
  t.nav.gettingStarted,
  t.nav.pos,
  t.nav.sales,
  t.nav.customers,
  t.nav.products,
  t.nav.inventoryDocs,
  t.nav.reports,
  t.nav.stores,
  t.nav.settings,
]
const USER_MENU = [
  t.nav.dashboard,
  t.nav.gettingStarted,
  t.nav.pos,
  t.nav.sales,
  t.nav.customers,
  t.nav.products,
  t.nav.reports,
]

const menuLinks = (page: Page) => page.getByRole('navigation', { name: t.nav.label }).getByRole('link')
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const logOut = (page: Page) => page.getByRole('button', { name: t.auth.logout }).click()
const alertInMain = (page: Page) => page.getByRole('main').getByRole('alert')

test('các màn hình sau đăng nhập không vi phạm CSP', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text())
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      document.documentElement.dataset.cspViolation = event.violatedDirective
    })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await logIn(page, ACCOUNTS.oneStore.username)
  // Menu trượt chèn style lúc chạy.
  await page.getByRole('button', { name: t.nav.open }).click()
  await expect(page.getByRole('dialog')).toBeVisible()

  await expect(page.locator('html')).not.toHaveAttribute('data-csp-violation')
  expect(violations).toEqual([])
})

test('chưa đăng nhập thì mọi trang trong ứng dụng đưa về trang đăng nhập', async ({ page }) => {
  for (const path of ['/', '/settings/']) {
    await page.goto(path)
    await expect(page).toHaveURL(LOGIN_URL)
  }
})

test('bỏ trống thì báo lỗi ở từng ô, sai mật khẩu thì hiện lỗi từ API', async ({ page }) => {
  await page.goto('/login/')
  await page.getByRole('button', { name: t.auth.submit }).click()
  await expect(page.getByLabel(t.auth.username)).toHaveAccessibleDescription(t.auth.usernameInvalid)
  await expect(page.getByLabel(t.auth.password)).toHaveAccessibleDescription(t.auth.passwordInvalid)

  await submitLogin(page, 'khong-co-ai', 'sai-mat-khau')

  await expect(alertInMain(page)).toHaveText('Sai tên đăng nhập hoặc mật khẩu')
  await expect(page).toHaveURL(LOGIN_URL)
})

test('Admin chọn cửa hàng rồi thấy đủ menu; đăng xuất thì không vào lại được', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await expect(heading(page, t.stores.pickTitle)).toBeVisible()
  await pickStore(page, STORES.first.name)

  await expect(heading(page, t.nav.dashboard)).toBeVisible()
  await expect(menuLinks(page)).toHaveText(ADMIN_MENU)

  await logOut(page)
  await expect(page).toHaveURL(LOGIN_URL)
  await page.goto('/')
  await expect(page).toHaveURL(LOGIN_URL)
})

test('User một cửa hàng vào thẳng, chỉ thấy menu của User', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)

  await expect(heading(page, t.nav.dashboard)).toBeVisible()
  await expect(menuLinks(page)).toHaveText(USER_MENU)
  await expect(page.getByRole('banner')).toContainText(STORES.first.name)
  await expect(page.getByRole('banner')).toContainText(ACCOUNTS.oneStore.fullName)
  await expect(page.getByLabel(t.stores.current)).toHaveCount(0)

  await page.goto('/settings/')
  await expect(alertInMain(page)).toHaveText(t.pages.forbidden)

  // Đã đăng nhập thì trang đăng nhập đưa vào lại ứng dụng.
  await page.goto('/login/')
  await expect(heading(page, t.nav.dashboard)).toBeVisible()
})

test('User hai cửa hàng chọn và đổi cửa hàng, lựa chọn còn sau khi tải lại', async ({ page }) => {
  await logIn(page, ACCOUNTS.twoStores.username)
  await pickStore(page, STORES.second.name)

  const switcher = page.getByLabel(t.stores.current)
  await expect(switcher.locator('option:checked')).toHaveText(STORES.second.name)
  await switcher.selectOption({ label: STORES.first.name })
  await expect(switcher.locator('option:checked')).toHaveText(STORES.first.name)

  await page.reload()
  await expect(switcher.locator('option:checked')).toHaveText(STORES.first.name)
})

test('phiên mất giữa chừng thì thao tác tiếp theo đưa về trang đăng nhập', async ({ page, context }) => {
  await logIn(page, ACCOUNTS.twoStores.username)
  await pickStore(page, STORES.first.name)
  await expect(heading(page, t.nav.dashboard)).toBeVisible()

  await context.clearCookies()
  await page.getByLabel(t.stores.current).selectOption({ label: STORES.second.name })

  await expect(page).toHaveURL(LOGIN_URL)
  await expect(page.getByLabel(t.auth.username)).toBeVisible()
})

test('User chưa được gán cửa hàng thấy thông báo và đăng xuất được', async ({ page }) => {
  await logIn(page, ACCOUNTS.noStore.username)

  await expect(heading(page, t.stores.unassignedTitle)).toBeVisible()
  await expect(page.getByRole('navigation', { name: t.nav.label })).toHaveCount(0)
  await logOut(page)
  await expect(page).toHaveURL(LOGIN_URL)
})

test('Admin chưa có cửa hàng nào vẫn vào được ứng dụng', async ({ page }) => {
  await page.route('**/api/v1/auth/stores', (route) =>
    route.fulfill({ json: { items: [], currentStoreId: null } }),
  )
  await logIn(page, ACCOUNTS.admin.username)

  await expect(heading(page, t.nav.dashboard)).toBeVisible()
  await expect(menuLinks(page)).toHaveText(ADMIN_MENU)
})

test('không tải được cửa hàng thì báo lỗi, bấm thử lại thì vào được', async ({ page }) => {
  let broken = true
  await page.route('**/api/v1/auth/stores', (route) => (broken ? route.abort() : route.continue()))
  await logIn(page, ACCOUNTS.oneStore.username)
  await expect(alertInMain(page)).toHaveText(t.errors.network)

  broken = false
  await page.getByRole('button', { name: t.common.retry }).click()

  await expect(heading(page, t.nav.dashboard)).toBeVisible()
})

test('màn hình điện thoại: menu trượt mở được, chọn mục thì đóng', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await logIn(page, ACCOUNTS.oneStore.username)
  await expect(heading(page, t.nav.dashboard)).toBeVisible()
  await expect(menuLinks(page)).toHaveCount(0)

  await page.getByRole('button', { name: t.nav.open }).click()
  await expect(menuLinks(page)).toHaveText(USER_MENU)
  await page.getByRole('dialog').getByRole('link', { name: t.nav.pos, exact: true }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(heading(page, t.nav.pos)).toBeVisible()
  // Trang không bị cuộn ngang.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('Ctrl+K: gõ tên không dấu, chọn bằng phím rồi Enter thì mở chức năng', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)
  await expect(heading(page, t.nav.dashboard)).toBeVisible()

  await page.keyboard.press('Control+k')
  const input = page.getByRole('combobox', { name: t.nav.paletteInput })
  await input.fill('khach hang')
  await expect(page.getByRole('option')).toHaveText([new RegExp(t.nav.customers)])
  await input.press('Enter')

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(heading(page, t.nav.customers)).toBeVisible()

  // Mở lại thì bắt đầu từ danh sách đầy đủ; mũi tên lên vòng xuống mục cuối.
  await page.keyboard.press('Control+k')
  await expect(input).toHaveValue('')
  await input.press('ArrowUp')
  const selected = page.getByRole('option', { selected: true })
  await expect(selected).toContainText(t.nav.reports)
  await expect(selected).toBeInViewport()
})

test('thu gọn thanh bên: menu vẫn dùng được, lựa chọn còn sau khi tải lại', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)
  await expect(heading(page, t.nav.dashboard)).toBeVisible()

  await page.getByRole('button', { name: t.nav.collapse }).click()
  await page.reload()

  await expect(page.getByRole('button', { name: t.nav.expand })).toBeVisible()
  await expect(menuLinks(page)).toHaveText(USER_MENU)
  await menuLinks(page).filter({ hasText: t.nav.products }).click()
  await expect(heading(page, t.nav.products)).toBeVisible()

  await page.getByRole('button', { name: t.nav.expand }).click()
  await expect(page.getByRole('button', { name: t.nav.collapse })).toBeVisible()
})
