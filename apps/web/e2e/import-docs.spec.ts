import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const PRODUCT = 'Bút bi nhập kho E2E'
const WAREHOUSE = 'Kho cửa hàng 2'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name })

/**
 * Tạo hàng qua API với mã riêng: tạo bằng giao diện sẽ tiêu một mã tự sinh (SP000001) mà
 * products.spec.ts đang chờ.
 */
async function createProduct(page: Page) {
  const response = await page.request.post('/api/v1/products', {
    headers: { origin: new URL(page.url()).origin },
    data: {
      code: 'BUTBIE2E',
      barcode: '',
      name: PRODUCT,
      categoryId: null,
      unit: 'cây',
      salePrice: 5000,
      costPrice: 0,
      minStock: 0,
      note: '',
    },
  })
  expect(response.status()).toBe(201)
  return ((await response.json()) as { id: string }).id
}

/** products.spec.ts chờ danh sách hàng đang kinh doanh trống khi xong, nên ngừng hàng của spec này. */
async function retireProduct(page: Page, id: string) {
  const response = await page.request.post(`/api/v1/products/${id}/deactivate`, {
    headers: { origin: new URL(page.url()).origin },
  })
  expect(response.status()).toBe(204)
}

test('Admin lập phiếu nhập: lưu nháp, mở lại sửa rồi hoàn thành; phiếu hoàn thành chỉ xem', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const productId = await createProduct(page)

  await nav(page, t.nav.inventoryDocs).click()
  await page.getByRole('link', { name: t.importDocs.add }).click()
  await page.getByLabel(t.importDocs.warehouse).selectOption({ label: WAREHOUSE })
  await page.getByLabel(t.importDocs.supplier).fill('Nhà cung cấp E2E')
  await page.getByLabel(t.importDocs.search).fill('nhập kho E2E')
  await page.getByRole('button', { name: t.importDocs.addProduct(PRODUCT) }).click()
  const line = page.getByRole('listitem', { name: PRODUCT })
  await line.getByLabel(`${t.importDocs.quantity} (cây)`).fill('50')
  await line.getByLabel(t.importDocs.unitPrice).fill('3.000')
  // R9: thành tiền của dòng và tổng ở thanh dưới tính ngay khi gõ.
  await expect(line).toContainText('150.000đ')
  await expect(page.getByRole('definition').filter({ hasText: '150.000đ' })).toBeVisible()
  await button(page, t.importDocs.saveDraft).click()

  const docs = page.getByRole('table', { name: t.importDocs.title })
  await expect(docs).toContainText(t.importDocs.statuses.DRAFT)
  await docs.getByRole('link').first().click()
  await expect(page.getByLabel(t.importDocs.supplier)).toHaveValue('Nhà cung cấp E2E')
  await button(page, t.importDocs.complete).click()

  await expect(
    docs
      .getByRole('row')
      .filter({ has: page.getByRole('cell') })
      .first(),
  ).toContainText(t.importDocs.statuses.DONE)
  await docs.getByRole('link').first().click()
  await expect(page.getByRole('list', { name: t.importDocs.lines })).toContainText(PRODUCT)
  await expect(page.getByRole('definition').filter({ hasText: t.importDocs.statuses.DONE })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: '150.000đ' })).toBeVisible()
  await expect(button(page, t.importDocs.complete)).toHaveCount(0)
  await retireProduct(page, productId)
})

test('Phiếu không có dòng hàng bị chặn ngay trên form', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await nav(page, t.nav.inventoryDocs).click()
  await page.getByRole('link', { name: t.importDocs.add }).click()

  await button(page, t.importDocs.complete).click()

  await expect(page.getByRole('alert').filter({ hasText: t.importDocs.linesInvalid })).toBeVisible()
})
