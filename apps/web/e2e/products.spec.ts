import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const NAME = 'Cà phê rang xay'

const list = (page: Page) => page.getByRole('list', { name: t.nav.products })
const row = (page: Page, name: string) => list(page).getByRole('listitem').filter({ hasText: name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const save = (page: Page) => dialog(page).getByRole('button', { name: t.common.save }).click()

async function openProducts(page: Page) {
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.products })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.products })).toBeVisible()
}

async function addProduct(page: Page, name: string, fields: [label: string, value: string][]) {
  await button(page, t.products.add).click()
  await dialog(page).getByLabel(t.products.name).fill(name)
  for (const [label, value] of fields) await dialog(page).getByLabel(label).fill(value)
  await save(page)
}

const image = (page: Page, name: string) =>
  row(page, name).getByRole('img', { name: t.products.imageOf(name) })

const pickImage = (page: Page, name: string, buffer: Buffer) =>
  dialog(page).getByLabel(t.products.image).setInputFiles({ name, mimeType: 'image/png', buffer })

/** Ảnh đã tải xong từ API và đã được thu nhỏ trước khi gửi (màn hình test rộng 1280 px). */
const expectLoaded = (page: Page, name: string) =>
  expect.poll(() => image(page, name).evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBe(800)

const confirm = (page: Page, action: string) =>
  dialog(page).getByRole('button', { name: action, exact: true }).click()

test('Admin thêm, tìm, sửa, ngừng, xoá hàng hoá; nhân viên chỉ xem, không thấy giá vốn', async ({
  page,
  browser,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await openProducts(page)

  await addProduct(page, NAME, [
    [t.products.unit, 'gói'],
    [t.products.salePrice, '25.000'],
    [t.products.initialCostPrice, '18000'],
    [t.products.minStock, '2,5'],
  ])
  await expect(row(page, NAME)).toContainText('SP000001')
  await expect(row(page, NAME)).toContainText(t.products.salePriceOf('25.000đ', 'gói'))
  await expect(row(page, NAME)).toContainText(t.products.costPriceOf('18.000đ'))
  await expect(row(page, NAME)).toContainText(t.products.minStockOf('2,5', 'gói'))

  // Trùng mã: báo lỗi và giữ hộp thoại.
  await addProduct(page, 'Trà sen', [
    [t.products.code, 'sp000001'],
    [t.products.unit, 'hộp'],
  ])
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await dialog(page).getByLabel(t.products.code).fill('')
  await save(page)
  await expect(row(page, 'Trà sen')).toContainText('SP000002')

  // Gõ không dấu vẫn ra.
  await page.getByLabel(t.products.search).fill('ca phe')
  await expect(row(page, 'Trà sen')).toHaveCount(0)
  await expect(row(page, NAME)).toBeVisible()
  await page.getByLabel(t.products.search).fill('')

  // Chưa nhập kho nên hàng có mức tối thiểu là sắp hết.
  await page.getByLabel(t.products.lowStock).check()
  await expect(row(page, 'Trà sen')).toHaveCount(0)
  await expect(row(page, NAME)).toBeVisible()
  await page.getByLabel(t.products.lowStock).uncheck()

  await button(page, t.products.edit(NAME)).click()
  await expect(dialog(page).getByLabel(t.products.initialCostPrice)).toHaveCount(0)
  await dialog(page).getByLabel(t.products.salePrice).fill('27.000')
  await save(page)
  await expect(row(page, NAME)).toContainText(t.products.salePriceOf('27.000đ', 'gói'))

  await button(page, t.products.edit(NAME)).click()
  await pickImage(page, 'hong.png', Buffer.from('khong phai anh'))
  await expect(dialog(page).getByRole('alert')).toHaveText(t.products.imageUnreadable)
  await pickImage(page, 'anh.png', await page.screenshot())
  await expect(button(page, t.products.removeImage)).toBeVisible()
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: t.common.close }).click()
  await expectLoaded(page, NAME)

  await button(page, t.products.deactivate(NAME)).click()
  await confirm(page, t.common.deactivate)
  await expect(row(page, NAME)).toHaveCount(0)
  await page.getByLabel(t.products.status).selectOption('inactive')
  await expect(row(page, NAME)).toContainText(t.products.inactive)
  await button(page, t.products.activate(NAME)).click()
  await confirm(page, t.common.reactivate)
  await expect(row(page, NAME)).toHaveCount(0)
  await page.getByLabel(t.products.status).selectOption('active')
  await expect(row(page, NAME)).toBeVisible()

  const staff = await browser.newPage()
  await logIn(staff, ACCOUNTS.oneStore.username)
  await openProducts(staff)
  await expect(row(staff, NAME)).toContainText('27.000đ')
  await expect(row(staff, NAME)).not.toContainText('18.000đ')
  await expectLoaded(staff, NAME)
  await expect(button(staff, t.products.add)).toHaveCount(0)
  await expect(list(staff).getByRole('button')).toHaveCount(0)
  await staff.close()

  await button(page, t.products.edit(NAME)).click()
  await button(page, t.products.removeImage).click()
  await expect(button(page, t.products.removeImage)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: t.common.close }).click()
  await expect(image(page, NAME)).toHaveCount(0)

  for (const name of [NAME, 'Trà sen']) {
    await button(page, t.products.remove(name)).click()
    await confirm(page, t.common.delete)
    await expect(row(page, name)).toHaveCount(0)
  }
  await expect(page.getByText(t.products.empty)).toBeVisible()
})
