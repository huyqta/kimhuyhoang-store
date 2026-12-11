// Tên file đứng cuối: spec này tạo hàng và hoá đơn, trong khi các spec trước đòi danh sách trống.
import { type Dashboard, formatCount, formatMoney, newUuid, toVnDateString } from '@kimhuyhoang/shared'
import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const PRICE = 10_000
const text = t.dashboard

async function post(page: Page, path: string, data: object) {
  const response = await page.request.post(`/api/v1/${path}`, {
    headers: { origin: new URL(page.url()).origin },
    data,
  })
  expect(response.status()).toBe(201)
  return (await response.json()) as { id: string }
}

const read = async <T>(page: Page, path: string) =>
  (await (await page.request.get(`/api/v1/${path}`)).json()) as T

/** Bán 3 cái rồi nhận trả 1 cái ở cửa hàng đang làm việc. */
async function sellAndReturn(page: Page) {
  const product = await post(page, 'products', {
    code: 'TONGQUANE2E',
    barcode: '',
    name: 'Hàng tổng quan E2E',
    categoryId: null,
    unit: 'cái',
    salePrice: PRICE,
    costPrice: 0,
    minStock: 0,
    note: '',
  })
  const { warehouseId } = await read<{ warehouseId: string }>(page, 'pos/catalog')
  await post(page, 'import-docs', {
    id: crypto.randomUUID(),
    warehouseId,
    reason: 'PURCHASE',
    supplierName: '',
    note: '',
    status: 'DONE',
    items: [{ productId: product.id, quantity: 10_000, unitPrice: 1000 }],
  })
  const invoice = await post(page, 'invoices', {
    id: newUuid(),
    customerId: null,
    items: [{ productId: product.id, quantity: 3000, unitPrice: PRICE, discount: 0 }],
    discount: 0,
    paidCash: 3 * PRICE,
    paidTransfer: 0,
  })
  await post(page, `invoices/${invoice.id}/returns`, {
    id: newUuid(),
    items: [{ productId: product.id, quantity: 1000 }],
    refundMethod: 'CASH',
  })
}

const card = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

test('Tổng quan khớp lịch sử bán hàng, đổi được cách tính doanh thu', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await expect(page.getByRole('navigation', { name: t.nav.label })).toBeVisible()
  const before = await read<Dashboard>(page, 'dashboard')
  await sellAndReturn(page)

  const today = toVnDateString(Date.now())
  const history = await read<{ items: { total: number }[]; total: number }>(
    page,
    `invoices?from=${today}&to=${today}&status=DONE&pageSize=100`,
  )
  const sold = history.items.reduce((sum, invoice) => sum + invoice.total, 0)
  const returned = before.returnTotal + PRICE
  expect(sold).toBe(before.revenue + 3 * PRICE)

  await page.goto('/')
  await expect(card(page, text.revenue)).toContainText(formatMoney(sold))
  await expect(card(page, text.invoiceCount)).toContainText(formatCount(history.total))
  const comparison = page.getByRole('table', { name: text.comparison })
  const storeRow = comparison.getByRole('row').filter({ hasText: STORES.second.name })
  await expect(storeRow).toContainText(formatMoney(sold))

  const toggle = page.getByRole('switch', { name: text.deductReturns })
  await expect(toggle).not.toBeChecked()
  await toggle.click()
  await expect(card(page, text.revenue)).toContainText(text.netHint(formatMoney(sold), formatMoney(returned)))
  await expect(
    card(page, text.revenue).getByText(formatMoney(sold - returned), { exact: true }),
  ).toBeVisible()
  await expect(storeRow).toContainText(formatMoney(sold - returned))

  // Cách xem được nhớ sau khi tải lại.
  await page.reload()
  await expect(toggle).toBeChecked()

  await page.getByRole('link', { name: text.openStockReport }).click()
  await expect(page.getByRole('tab', { name: t.stockReport.lowStockTab })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  await page.getByRole('button', { name: t.auth.logout }).click()
  await logIn(page, ACCOUNTS.oneStore.username)
  await expect(card(page, text.totalDebt)).toBeVisible()
  await expect(page.getByRole('table', { name: text.comparison })).toHaveCount(0)
})
