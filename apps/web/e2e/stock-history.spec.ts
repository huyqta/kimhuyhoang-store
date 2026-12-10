import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const WAREHOUSE = 'Kho cửa hàng 2'
const PRODUCT = 'Hàng thẻ kho E2E'
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

/** Tạo hàng riêng và nhập 5 cái rồi xuất 2 cái qua API; trả id hàng và số phiếu nhập. */
async function seedMovements(page: Page) {
  const created = await page.request.post('/api/v1/products', {
    headers: origin(page),
    data: {
      code: 'THEKHOE2E',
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
  const { id: productId } = (await created.json()) as { id: string }
  const warehouses = (await (await page.request.get('/api/v1/warehouses')).json()) as {
    items: { id: string; name: string }[]
  }
  const warehouseId = warehouses.items.find((w) => w.name === WAREHOUSE)?.id
  const imported = await page.request.post('/api/v1/import-docs', {
    headers: origin(page),
    data: {
      id: crypto.randomUUID(),
      warehouseId,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 5000, unitPrice: 1000 }],
    },
  })
  expect(imported.status()).toBe(201)
  const exported = await page.request.post('/api/v1/export-docs', {
    headers: origin(page),
    data: {
      id: crypto.randomUUID(),
      warehouseId,
      reason: 'DISPOSAL',
      note: '',
      items: [{ productId, quantity: 2000 }],
    },
  })
  expect(exported.status()).toBe(201)
  const { docNo } = (await imported.json()) as { docNo: string }
  return { productId, importNo: docNo }
}

test('Admin xem lịch sử phiếu kho có lọc và thẻ kho khớp tồn hiện tại', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const { productId, importNo } = await seedMovements(page)

  await page.goto('/inventory-docs/history/')
  const list = page.getByRole('table', { name: t.stockHistory.title })
  await expect(list.getByRole('link', { name: t.stockHistory.open(importNo) })).toBeVisible()
  await page.getByLabel(t.stockHistory.type).selectOption('EXPORT')
  await expect(list.getByRole('link', { name: t.stockHistory.open(importNo) })).toHaveCount(0)
  await page.getByLabel(t.stockHistory.type).selectOption('IMPORT')
  await list.getByRole('link', { name: t.stockHistory.open(importNo) }).click()
  await expect(page).toHaveURL(/\/inventory-docs\/import\/\?id=/)

  const card = new URLSearchParams({ productId, name: PRODUCT, unit: 'cái' })
  await page.goto(`/products/stock-card/?${card}`)
  await page.getByLabel(t.stockCard.warehouse, { exact: true }).selectOption({ label: WAREHOUSE })
  await expect(page.getByText(t.stockCard.current('3', 'cái'))).toBeVisible()
  const rows = page.getByRole('table', { name: t.stockCard.table }).getByRole('row')
  // Tiêu đề + phiếu xuất (tồn sau 3) + phiếu nhập (tồn sau 5), mới nhất trước.
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(1)).toContainText('3')
  await expect(rows.nth(2)).toContainText(importNo)

  // products.spec.ts chờ danh sách hàng đang kinh doanh trống khi xong, nên ngừng hàng của spec này.
  const retired = await page.request.post(`/api/v1/products/${productId}/deactivate`, {
    headers: origin(page),
  })
  expect(retired.status()).toBe(204)
})
