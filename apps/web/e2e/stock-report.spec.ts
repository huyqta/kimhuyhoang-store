import { expect, test, type Page } from '@playwright/test'
import { formatMoney } from '@kimhuyhoang/shared'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const WAREHOUSE = 'Kho cửa hàng 2'
const CATEGORY = 'Nhóm báo cáo tồn E2E'
const PRODUCT = 'Hàng báo cáo tồn E2E'
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

async function create(page: Page, path: string, data: object) {
  const response = await page.request.post(`/api/v1/${path}`, { headers: origin(page), data })
  expect(response.status()).toBe(201)
  return (await response.json()) as { id: string }
}

/** Hàng riêng trong nhóm riêng: nhập 5 cái giá 1.000đ, tồn tối thiểu 10 cái. */
async function seedStock(page: Page) {
  const category = await create(page, 'categories', { name: CATEGORY, parentId: null })
  const product = await create(page, 'products', {
    code: 'BAOCAOTONE2E',
    barcode: '',
    name: PRODUCT,
    categoryId: category.id,
    unit: 'cái',
    salePrice: 5000,
    costPrice: 0,
    minStock: 10_000,
    note: '',
  })
  const warehouses = (await (await page.request.get('/api/v1/warehouses')).json()) as {
    items: { id: string; name: string }[]
  }
  await create(page, 'import-docs', {
    id: crypto.randomUUID(),
    warehouseId: warehouses.items.find((w) => w.name === WAREHOUSE)?.id,
    reason: 'PURCHASE',
    supplierName: '',
    note: '',
    status: 'DONE',
    items: [{ productId: product.id, quantity: 5000, unitPrice: 1000 }],
  })
  return { productId: product.id, categoryId: category.id }
}

const stockRow = (page: Page, table: string) =>
  page.getByRole('table', { name: table }).getByRole('row').filter({ hasText: PRODUCT })

test('Admin lọc báo cáo tồn và thấy giá trị; nhân viên không thấy giá vốn', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const { productId, categoryId } = await seedStock(page)

  await page.goto('/reports/')
  await page.getByLabel(t.stockReport.store, { exact: true }).selectOption({ label: STORES.second.name })
  await page.getByLabel(t.stockReport.warehouse, { exact: true }).selectOption({ label: WAREHOUSE })
  await page.getByLabel(t.stockReport.category, { exact: true }).selectOption({ label: CATEGORY })

  await expect(stockRow(page, t.stockReport.stockTab)).toContainText(formatMoney(5000))
  await expect(page.getByRole('region', { name: t.stockReport.totalValue })).toContainText(formatMoney(5000))

  await page.getByRole('tab', { name: t.stockReport.lowStockTab }).click()
  await expect(stockRow(page, t.stockReport.lowStockTab)).toContainText('10 cái')

  await page.getByRole('tab', { name: t.stockReport.movementTab }).click()
  // Kỳ mặc định là đầu tháng đến hôm nay: tồn đầu 0, nhập 5, xuất 0, tồn cuối 5.
  await expect(stockRow(page, t.stockReport.movementTab).getByRole('cell')).toContainText([
    PRODUCT,
    '0 cái',
    '5 cái',
    '0 cái',
    '5 cái',
  ])

  await page.getByRole('button', { name: t.auth.logout }).click()
  await logIn(page, ACCOUNTS.twoStores.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/reports/')

  await expect(stockRow(page, t.stockReport.stockTab)).toContainText('5 cái')
  const table = page.getByRole('table', { name: t.stockReport.stockTab })
  await expect(table.getByRole('columnheader', { name: t.stockReport.columns.costPrice })).toHaveCount(0)
  await expect(page.getByRole('region', { name: t.stockReport.totalValue })).toHaveCount(0)
  await expect(page.getByLabel(t.stockReport.store, { exact: true })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: t.stockReport.movementTab })).toHaveCount(0)

  // Spec chạy sau đòi danh sách hàng đang kinh doanh trống và đếm đúng số nhóm hàng: dọn dữ liệu.
  await page.getByRole('button', { name: t.auth.logout }).click()
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const headers = origin(page)
  const moved = await page.request.patch(`/api/v1/products/${productId}`, {
    headers,
    data: { categoryId: null },
  })
  expect(moved.status()).toBe(200)
  expect((await page.request.delete(`/api/v1/categories/${categoryId}`, { headers })).status()).toBe(204)
  const retired = await page.request.post(`/api/v1/products/${productId}/deactivate`, { headers })
  expect(retired.status()).toBe(204)
})
