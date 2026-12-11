import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const PRODUCT = 'Bút xoá xuất kho E2E'
const WAREHOUSE = 'Kho cửa hàng 2'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name })
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

/** Tạo hàng và nhập sẵn 10 cây qua API với mã riêng (xem import-docs.spec.ts về mã tự sinh). */
async function createStockedProduct(page: Page) {
  const created = await page.request.post('/api/v1/products', {
    headers: origin(page),
    data: {
      code: 'BUTXOAE2E',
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
  expect(created.status()).toBe(201)
  const { id } = (await created.json()) as { id: string }
  const warehouses = (await (await page.request.get('/api/v1/warehouses')).json()) as {
    items: { id: string; name: string }[]
  }
  const warehouseId = warehouses.items.find((w) => w.name === WAREHOUSE)?.id
  const imported = await page.request.post('/api/v1/import-docs', {
    headers: origin(page),
    data: {
      id: crypto.randomUUID(),
      warehouseId,
      reason: 'OPENING_STOCK',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId: id, quantity: 10_000, unitPrice: 1000 }],
    },
  })
  expect(imported.status()).toBe(201)
  return id
}

/** products.spec.ts chờ danh sách hàng đang kinh doanh trống khi xong, nên ngừng hàng của spec này. */
async function retireProduct(page: Page, id: string) {
  const response = await page.request.post(`/api/v1/products/${id}/deactivate`, {
    headers: origin(page),
  })
  expect(response.status()).toBe(204)
}

async function openForm(page: Page) {
  await nav(page, t.nav.inventoryDocs).click()
  await page.getByRole('link', { name: t.exportDocs.add }).click()
  await page.getByLabel(t.exportDocs.warehouse).selectOption({ label: WAREHOUSE })
  await page.getByLabel(t.importDocs.search).fill('xuất kho E2E')
  await page.getByRole('button', { name: t.importDocs.addProduct(PRODUCT) }).click()
}

test('Admin xuất kho: xuất vượt tồn bị chặn, sửa lại số lượng thì xuất được và phiếu hiện trong danh sách', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const productId = await createStockedProduct(page)

  await openForm(page)
  await page.getByLabel(t.exportDocs.reason).selectOption('DISPOSAL')
  const line = page.getByRole('listitem', { name: PRODUCT })
  await line.getByLabel(`${t.exportDocs.quantity} (cây)`).fill('11')
  await button(page, t.exportDocs.complete).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Không đủ tồn kho' })).toBeVisible()

  await line.getByLabel(`${t.exportDocs.quantity} (cây)`).fill('4')
  await button(page, t.exportDocs.complete).click()

  const docs = page.getByRole('table', { name: t.exportDocs.title })
  await expect(
    docs
      .getByRole('row')
      .filter({ has: page.getByRole('cell') })
      .first(),
  ).toContainText(t.exportDocs.reasons.DISPOSAL)
  await docs.getByRole('link').first().click()
  await expect(page.getByRole('list', { name: t.exportDocs.lines })).toContainText(PRODUCT)
  await expect(page.getByRole('definition').filter({ hasText: t.stockHistory.statuses.DONE })).toBeVisible()
  await retireProduct(page, productId)
})

test('Phiếu xuất bắt buộc chọn lý do và có dòng hàng', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await nav(page, t.nav.inventoryDocs).click()
  await page.getByRole('link', { name: t.exportDocs.add }).click()

  await button(page, t.exportDocs.complete).click()

  await expect(page.getByRole('alert').filter({ hasText: t.exportDocs.reasonInvalid })).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: t.importDocs.linesInvalid })).toBeVisible()
})
