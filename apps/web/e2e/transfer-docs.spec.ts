import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const PRODUCT = 'Thước chuyển kho E2E'
const FROM = 'Kho cửa hàng 2'
const TO = 'Kho cửa hàng 1'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name })
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

/** Tạo hàng và nhập sẵn 10 cái vào kho nguồn qua API với mã riêng. */
async function createStockedProduct(page: Page) {
  const created = await page.request.post('/api/v1/products', {
    headers: origin(page),
    data: {
      code: 'THUOCCKE2E',
      barcode: '',
      name: PRODUCT,
      categoryId: null,
      unit: 'cái',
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
  const imported = await page.request.post('/api/v1/import-docs', {
    headers: origin(page),
    data: {
      id: crypto.randomUUID(),
      warehouseId: warehouses.items.find((w) => w.name === FROM)?.id,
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
  const response = await page.request.post(`/api/v1/products/${id}/deactivate`, { headers: origin(page) })
  expect(response.status()).toBe(204)
}

async function openForm(page: Page) {
  await nav(page, t.nav.inventoryDocs).click()
  await page.getByRole('link', { name: t.transferDocs.add }).click()
  await page.getByLabel(t.transferDocs.fromWarehouse).selectOption({ label: FROM })
  await page.getByLabel(t.transferDocs.toWarehouse).selectOption({ label: TO })
  await page.getByLabel(t.importDocs.search).fill('chuyển kho E2E')
  await page.getByRole('button', { name: t.importDocs.addProduct(PRODUCT) }).click()
}

test('Admin chuyển kho: vượt tồn bị chặn, sửa lại số lượng thì chuyển được và phiếu hiện trong danh sách', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const productId = await createStockedProduct(page)

  await openForm(page)
  const line = page.getByRole('listitem', { name: PRODUCT })
  await line.getByLabel(`${t.transferDocs.quantity} (cái)`).fill('11')
  await button(page, t.transferDocs.complete).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Không đủ tồn kho' })).toBeVisible()

  await line.getByLabel(`${t.transferDocs.quantity} (cái)`).fill('4')
  await button(page, t.transferDocs.complete).click()

  const docs = page.getByRole('table', { name: t.transferDocs.title })
  await expect(
    docs
      .getByRole('row')
      .filter({ has: page.getByRole('cell') })
      .first(),
  ).toContainText(t.transferDocs.route(FROM, TO))
  await docs.getByRole('link').first().click()
  await expect(page.getByRole('list', { name: t.transferDocs.lines })).toContainText(PRODUCT)
  await expect(page.getByRole('definition').filter({ hasText: t.stockHistory.statuses.DONE })).toBeVisible()
  await retireProduct(page, productId)
})

test('Phiếu chuyển bắt buộc chọn kho nhận và có dòng hàng', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await nav(page, t.nav.inventoryDocs).click()
  await page.getByRole('link', { name: t.transferDocs.add }).click()

  await button(page, t.transferDocs.complete).click()

  await expect(page.getByRole('alert').filter({ hasText: t.transferDocs.toWarehouseInvalid })).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: t.importDocs.linesInvalid })).toBeVisible()
})
