import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const menu = (page: Page, name: string) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name, exact: true }).click()
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const picker = (page: Page) => page.getByRole('region', { name: t.customers.selected })
// Danh sách gợi ý của ô chọn khách (màn hình Bán hàng).
const list = (page: Page) => page.getByRole('list', { name: t.customers.list })
const table = (page: Page) => page.getByRole('table', { name: t.customers.list })

test('nhân viên thêm nhanh khách ở màn hình bán rồi tìm lại được', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)
  await menu(page, t.nav.pos)

  // Chữ đang tìm được điền sẵn vào form thêm nhanh.
  await picker(page).getByLabel(t.customers.search).fill('Phạm Thị Hường')
  await expect(picker(page).getByText(t.customers.noResults)).toBeVisible()
  await button(page, t.customers.quickAdd).click()
  await expect(dialog(page).getByLabel(t.customers.name)).toHaveValue('Phạm Thị Hường')
  await expect(dialog(page).getByLabel(t.customers.debtLimitOrDefault)).toHaveCount(0)
  await dialog(page).getByLabel(t.customers.phone).fill('0905 123 456')
  await dialog(page).getByRole('button', { name: t.common.save }).click()

  // Tạo xong là chọn luôn.
  await expect(picker(page)).toContainText('Phạm Thị Hường')
  await expect(picker(page)).toContainText('0905123456')

  await button(page, t.customers.clear).click()
  await picker(page).getByLabel(t.customers.search).fill('pham thi huong')
  await button(page, t.customers.pick('Phạm Thị Hường')).click()
  await expect(picker(page)).toContainText('0905123456')

  // Xoá trắng ô tìm rồi bấm Enter: không được chọn khách của lần tìm trước (đã ẩn).
  await button(page, t.customers.clear).click()
  const searchBox = picker(page).getByLabel(t.customers.search)
  await searchBox.fill('pham thi huong')
  await expect(button(page, t.customers.pick('Phạm Thị Hường'))).toBeVisible()
  await searchBox.fill('')
  await expect(list(page)).toHaveCount(0)
  await searchBox.press('Enter')
  await expect(picker(page)).toContainText(t.customers.walkIn)

  // Chữ mới chưa có kết quả trả về: Enter không được chọn kết quả của chữ cũ.
  await searchBox.fill('pham thi huong')
  await expect(button(page, t.customers.pick('Phạm Thị Hường'))).toBeVisible()
  let release: (() => void) | undefined
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/v1/customers?*', async (route) => {
    await held
    await route.continue()
  })
  const sent = page.waitForRequest((request) => request.url().includes('q=khong-co'))
  await searchBox.fill('khong-co')
  await sent
  await searchBox.press('Enter')
  await expect(picker(page)).toContainText(t.customers.walkIn)
  release?.()
  await expect(picker(page).getByText(t.customers.noResults)).toBeVisible()
  await page.unroute('**/api/v1/customers?*')

  // Trùng số điện thoại: báo lỗi và giữ hộp thoại.
  await picker(page).getByLabel(t.customers.search).fill('0905999999')
  await button(page, t.customers.quickAdd).click()
  await expect(dialog(page).getByLabel(t.customers.phone)).toHaveValue('0905999999')
  await dialog(page).getByLabel(t.customers.name).fill('Người khác')
  await dialog(page).getByLabel(t.customers.phone).fill('0905123456')
  await dialog(page).getByRole('button', { name: t.common.save }).click()
  await expect(dialog(page).getByRole('alert')).toBeVisible()
})

test('Admin đặt hạn mức mặc định, thêm, sửa, xoá khách; nhân viên không đổi được hạn mức', async ({
  page,
  browser,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)

  await menu(page, t.nav.settings)
  await page.getByLabel(t.settings.defaultDebtLimit).fill('500000')
  await button(page, t.common.save).click()
  await expect(page.getByText(t.common.savedToast)).toBeVisible()

  await menu(page, t.nav.customers)
  await button(page, t.customers.add).click()
  await dialog(page).getByLabel(t.customers.name).fill('Lê Văn Sỹ')
  await dialog(page).getByRole('button', { name: t.common.save }).click()
  const row = table(page).getByRole('row').filter({ hasText: 'Lê Văn Sỹ' })
  await expect(row).toContainText('500.000đ')

  await button(page, t.customers.edit('Lê Văn Sỹ')).click()
  await dialog(page).getByLabel(t.customers.debtLimit).fill('2000000')
  await dialog(page).getByRole('button', { name: t.common.save }).click()
  await expect(row).toContainText('2.000.000đ')

  const staff = await browser.newPage()
  await logIn(staff, ACCOUNTS.oneStore.username)
  await menu(staff, t.nav.customers)
  await expect(button(staff, t.customers.remove('Lê Văn Sỹ'))).toHaveCount(0)
  await button(staff, t.customers.edit('Lê Văn Sỹ')).click()
  await expect(dialog(staff).getByLabel(t.customers.debtLimit)).toHaveCount(0)
  await dialog(staff).getByLabel(t.customers.address).fill('Quận 3')
  await dialog(staff).getByRole('button', { name: t.common.save }).click()
  await expect(table(staff)).toContainText('Quận 3')
  await staff.close()

  await page.reload()
  await expect(row).toContainText('2.000.000đ')
  await button(page, t.customers.remove('Lê Văn Sỹ')).click()
  await dialog(page).getByRole('button', { name: t.common.delete }).click()
  await expect(row).toHaveCount(0)
})
