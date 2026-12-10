import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

// Danh mục giả trả qua route: không ghi vào D1 dùng chung của các spec khác.
const PRODUCT_COUNT = 120
const DRINKS = { id: 'cat-drinks', name: 'Đồ uống E2E', parentId: null }
const COFFEE = { id: 'cat-coffee', name: 'Cà phê E2E', parentId: DRINKS.id }
const SNACKS = { id: 'cat-snacks', name: 'Bánh kẹo E2E', parentId: null }
const COFFEE_PATH = `${DRINKS.name} › ${COFFEE.name}`

const products = Array.from({ length: PRODUCT_COUNT }, (_, index) => {
  const number = String(index + 1).padStart(3, '0')
  return {
    id: `p-${number}`,
    code: `GRID${number}`,
    barcode: '',
    name: `Hàng lưới ${number}`,
    // Một phần ba là cà phê, còn lại là bánh kẹo.
    categoryId: index % 3 === 0 ? COFFEE.id : SNACKS.id,
    unit: 'cái',
    salePrice: 10_000,
    storeSalePrice: 10_000,
    minStock: 0,
    note: '',
    isActive: true,
    imageKey: '',
    costPrice: 7_000,
  }
})
const COFFEE_COUNT = products.filter((product) => product.categoryId === COFFEE.id).length

async function openGrid(page: Page) {
  await page.route('**/api/v1/categories?*', (route) =>
    route.fulfill({ json: { items: [DRINKS, COFFEE, SNACKS], nextCursor: null } }),
  )
  // Hai trang cursor: bảng phải tự tải hết trước khi lọc trên trình duyệt.
  await page.route('**/api/v1/products?*', (route) => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor')
    const json = cursor
      ? { items: products.slice(100), nextCursor: null }
      : { items: products.slice(0, 100), nextCursor: 'trang-2' }
    return route.fulfill({ json })
  })
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page.goto('/products/')
  await expect(page.getByRole('table', { name: t.nav.products })).toBeVisible()
}

const table = (page: Page) => page.getByRole('table', { name: t.nav.products })
const dataRows = (page: Page) =>
  table(page)
    .getByRole('row')
    .filter({ has: page.getByRole('cell') })
const pager = (page: Page) => page.getByRole('navigation', { name: t.table.pagination })
const summary = (page: Page, from: number, to: number, total: number) =>
  page.getByText(t.table.range(String(from), String(to), String(total)))

test('lưới dữ liệu: tải hết nhiều trang, phân trang, đổi cỡ trang và nhớ sau khi tải lại', async ({
  page,
}) => {
  await openGrid(page)

  await expect(summary(page, 1, 50, PRODUCT_COUNT)).toBeVisible()
  await expect(dataRows(page)).toHaveCount(50)
  await pager(page).getByRole('button', { name: t.table.lastPage }).click()
  await expect(summary(page, 101, 120, PRODUCT_COUNT)).toBeVisible()
  await expect(pager(page).getByRole('button', { name: t.table.page('3') })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await page.getByLabel(t.table.pageSize).selectOption('20')
  await expect(dataRows(page)).toHaveCount(20)
  await page.reload()
  await expect(summary(page, 1, 20, PRODUCT_COUNT)).toBeVisible()
})

test('lưới dữ liệu: tìm không dấu, lọc chip có số đếm, xoá lọc', async ({ page }) => {
  await openGrid(page)

  await page.getByLabel(t.products.search).fill('hang luoi 007')
  await expect(dataRows(page)).toHaveCount(1)
  await expect(dataRows(page)).toContainText('GRID007')
  await page.getByRole('button', { name: t.table.clearFilters }).first().click()
  await expect(summary(page, 1, 50, PRODUCT_COUNT)).toBeVisible()

  await page.getByRole('button', { name: t.products.category, exact: true }).click()
  const coffee = page.getByRole('menuitemcheckbox', { name: new RegExp(COFFEE_PATH) })
  await expect(coffee).toContainText(String(COFFEE_COUNT))
  await coffee.click()
  await page.keyboard.press('Escape')
  await expect(summary(page, 1, COFFEE_COUNT, COFFEE_COUNT)).toBeVisible()
  await expect(dataRows(page).first()).toContainText(COFFEE_PATH)

  await page.getByRole('button', { name: t.table.clearFilters }).first().click()
  await expect(summary(page, 1, 50, PRODUCT_COUNT)).toBeVisible()
})

test('lưới dữ liệu: tìm nhiều từ không theo thứ tự và quay về trang 1', async ({ page }) => {
  await openGrid(page)

  await pager(page).getByRole('button', { name: t.table.lastPage }).click()
  await expect(summary(page, 101, 120, PRODUCT_COUNT)).toBeVisible()
  await page.getByLabel(t.products.search).fill('01 luoi')
  // "01" khớp 001, 010–019 và 101 → 12 dòng, hiện từ trang đầu.
  await expect(summary(page, 1, 12, 12)).toBeVisible()
})

test('lưới dữ liệu: lọc nhóm cha gồm cả nhóm con', async ({ page }) => {
  await openGrid(page)

  await page.getByRole('button', { name: t.products.category, exact: true }).click()
  await page
    .getByRole('menuitemcheckbox', { name: new RegExp(`^${DRINKS.name}\\s*${String(COFFEE_COUNT)}$`) })
    .click()
  await page.keyboard.press('Escape')
  await expect(summary(page, 1, COFFEE_COUNT, COFFEE_COUNT)).toBeVisible()
})

test('lưới dữ liệu: nhớ cột đã bật sau khi tải lại', async ({ page }) => {
  await openGrid(page)

  const barcodeHeader = table(page).getByRole('columnheader', { name: t.products.barcode })
  await expect(barcodeHeader).toHaveCount(0)
  await page.getByRole('button', { name: t.table.columns }).click()
  await page.getByRole('menuitemcheckbox', { name: t.products.barcode }).click()
  await page.keyboard.press('Escape')
  await expect(barcodeHeader).toBeVisible()

  await page.reload()
  await expect(barcodeHeader).toBeVisible()
})

test('lưới dữ liệu: nhóm theo nhóm hàng, thu gọn và mở lại một nhóm', async ({ page }) => {
  await openGrid(page)

  await page.getByRole('button', { name: t.table.groupBy }).click()
  await page.getByRole('menuitemradio', { name: t.products.category }).click()
  const group = table(page).getByRole('button', {
    name: t.table.groupToggle(`${t.products.category}: ${COFFEE_PATH}`, String(COFFEE_COUNT)),
  })
  await expect(group).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(t.table.groupSummary(String(PRODUCT_COUNT), '2'))).toBeVisible()

  await group.click()
  await expect(group).toHaveAttribute('aria-expanded', 'false')
  await expect(table(page).getByRole('row').filter({ hasText: 'GRID001' })).toHaveCount(0)
  await group.click()
  await expect(table(page).getByRole('row').filter({ hasText: 'GRID001' })).toHaveCount(1)
})
