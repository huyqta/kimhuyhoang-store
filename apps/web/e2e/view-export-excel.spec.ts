// Tên bắt đầu bằng `view-` để chạy sau các spec đòi danh sách chứng từ trống.
import { readFile } from 'node:fs/promises'
import { formatVnDate, newUuid } from '@kimhuyhoang/shared'
import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const WAREHOUSE = 'Kho cửa hàng 2'
const PRODUCT = 'Hàng xuất Excel E2E'
const MONEY = '#,##0"đ"'
const DATE = 'dd/mm/yyyy'
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

async function create(page: Page, path: string, data: object) {
  const response = await page.request.post(`/api/v1/${path}`, { headers: origin(page), data })
  expect(response.status()).toBe(201)
  return (await response.json()) as { id: string }
}

/** Nhập 2,5 kg giá 1.000đ rồi bán 1 kg giá 5.000đ: còn 1,5 kg. */
async function seedSale(page: Page) {
  const product = await create(page, 'products', {
    code: 'XUATEXCELE2E',
    barcode: '',
    name: PRODUCT,
    categoryId: null,
    unit: 'kg',
    salePrice: 5000,
    costPrice: 0,
    minStock: 0,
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
    items: [{ productId: product.id, quantity: 2500, unitPrice: 1000 }],
  })
  await create(page, 'invoices', {
    id: newUuid(),
    customerId: null,
    items: [{ productId: product.id, quantity: 1000, unitPrice: 5000, discount: 0 }],
    discount: 0,
    paidCash: 5000,
    paidTransfer: 0,
  })
  return product.id
}

/** Bấm nút xuất của một bảng và đọc lại file vừa tải. */
async function exportTable(page: Page, table: string) {
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: t.excel.exportOf(table), exact: true }).click()
  const download = await downloading
  const book = XLSX.read(await readFile(await download.path()), { cellNF: true })
  return { fileName: download.suggestedFilename(), book }
}

/** Các dòng dữ liệu của một trang tính, mỗi ô tra theo tiêu đề cột. */
function rowsOf(book: XLSX.WorkBook, index = 0) {
  const sheet = book.Sheets[book.SheetNames[index] ?? ''] ?? {}
  const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1')
  const cellAt = (r: number, c: number) => sheet[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject
  const columns = Array.from({ length: range.e.c + 1 }, (_, c) => String(cellAt(0, c).v))
  const rows = Array.from({ length: range.e.r }, (_, r) =>
    Object.fromEntries(columns.map((header, c) => [header, cellAt(r + 1, c)])),
  )
  return { columns, rows }
}

const productRow = (book: XLSX.WorkBook) =>
  rowsOf(book).rows.find((row) => row[t.stockReport.columns.product]?.v === PRODUCT)

test('R12: xuất Excel đúng định dạng tiền và ngày; file của nhân viên không có giá vốn', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const productId = await seedSale(page)
  const columns = t.stockReport.columns

  await page.goto('/reports/')
  const stock = await exportTable(page, t.stockReport.stockTab)
  expect(stock.fileName).toMatch(/^ton-kho-\d{4}-\d{2}-\d{2}\.xlsx$/)
  expect(productRow(stock.book)).toMatchObject({
    [columns.quantity]: { t: 'n', v: 1.5 },
    [columns.costPrice]: { t: 'n', v: 1000, z: MONEY },
    [columns.stockValue]: { t: 'n', v: 1500, z: MONEY },
  })

  await page.getByRole('tab', { name: t.stockReport.movementTab }).click()
  const movements = await exportTable(page, t.stockReport.movementTab)
  expect(productRow(movements.book)).toMatchObject({
    [columns.incoming]: { v: 2.5 },
    [columns.outgoing]: { v: 1 },
    [columns.closing]: { v: 1.5 },
  })

  await page.getByRole('tab', { name: t.salesReport.tab }).click()
  const sales = rowsOf((await exportTable(page, t.salesReport.tab)).book).rows
  // Dòng cuối là tổng cộng; các dòng trên là ngày thật của Excel.
  expect(sales.at(-1)?.[t.salesReport.groups.day]?.v).toBe(t.print.total)
  expect(sales.at(-2)?.[t.salesReport.groups.day]).toMatchObject({ t: 'n', z: DATE })
  expect(sales.at(-1)?.[t.salesReport.revenue]).toMatchObject({ t: 'n', z: MONEY })
  const top = await exportTable(page, t.salesReport.topTitle(20))
  expect(productRow(top.book)).toBeDefined()

  await page.getByRole('tab', { name: t.debtReport.tab }).click()
  const debt = await exportTable(page, t.debtReport.byStore)
  expect(debt.book.SheetNames).toEqual([t.excel.summarySheet, t.debtReport.byStore])
  expect(rowsOf(debt.book).rows[0]?.[t.excel.amount]).toMatchObject({ t: 'n', z: MONEY })
  const debtMovements = rowsOf((await exportTable(page, t.debtReport.movements)).book)
  expect(debtMovements.rows.at(-1)?.[t.stockReport.store]?.v).toBe(t.print.total)

  await page.goto('/sales/')
  const invoiceFile = await exportTable(page, t.nav.sales)
  // Mặc định lọc tháng này: tên file ghi khoảng ngày đó.
  expect(invoiceFile.fileName).toMatch(/^hoa-don-tu-\d{4}-\d{2}-01-den-\d{4}-\d{2}-\d{2}\.xlsx$/)
  const invoices = rowsOf(invoiceFile.book)
  expect(invoices.columns).toContain(t.salesHistory.seller)
  expect(invoices.columns).toContain(t.salesHistory.returnState)
  expect(invoices.rows[0]?.[t.salesHistory.returnedTotal]).toMatchObject({ t: 'n', v: 0, z: MONEY })
  const soldAt = invoices.rows[0]?.[t.salesHistory.soldAt]
  // `w` là chữ Excel sẽ hiện trong ô.
  expect(soldAt).toMatchObject({ t: 'n', z: DATE, w: formatVnDate(Date.now()) })
  expect(invoices.rows[0]?.[t.salesHistory.total]).toMatchObject({ t: 'n', v: 5000, z: MONEY })

  // R12: file của nhân viên không có giá vốn và giá trị tồn.
  await page.getByRole('button', { name: t.auth.logout }).click()
  await logIn(page, ACCOUNTS.twoStores.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/reports/')
  const forUser = rowsOf((await exportTable(page, t.stockReport.stockTab)).book)
  expect(forUser.columns).toContain(columns.quantity)
  expect(forUser.columns).not.toContain(columns.costPrice)
  expect(forUser.columns).not.toContain(columns.stockValue)
  await page.goto('/sales/')
  const ownInvoices = rowsOf((await exportTable(page, t.nav.sales)).book)
  expect(ownInvoices.columns).toContain(t.salesHistory.total)
  expect(ownInvoices.columns).not.toContain(t.salesHistory.seller)

  // Spec chạy sau đòi danh sách hàng đang kinh doanh trống.
  await page.getByRole('button', { name: t.auth.logout }).click()
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const retired = await page.request.post(`/api/v1/products/${productId}/deactivate`, {
    headers: origin(page),
  })
  expect(retired.status()).toBe(204)
})

test('Xuất danh sách hoá đơn lấy đủ mọi trang, không chỉ trang đang xem', async ({ page }) => {
  const total = 150
  // Giả API: kiểm vòng tải trang mà không phải tạo 150 hoá đơn thật.
  await page.route('**/api/v1/invoices?*', async (route) => {
    const query = new URL(route.request().url()).searchParams
    const number = Number(query.get('page'))
    const pageSize = Number(query.get('pageSize'))
    const first = (number - 1) * pageSize
    const items = Array.from({ length: Math.max(0, Math.min(pageSize, total - first)) }, (_, index) => ({
      id: `fake-${String(first + index)}`,
      invoiceNo: `HD${String(first + index)}`,
      status: 'DONE',
      soldAt: Date.now(),
      total: 1000,
      debtAmount: 0,
      returnedTotal: 0,
      returnStatus: index === 0 ? 'FULL' : 'NONE',
      customerName: null,
      sellerName: 'E2E',
    }))
    await route.fulfill({ json: { items, total, page: number, pageSize } })
  })
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/sales/')

  const { rows } = rowsOf((await exportTable(page, t.nav.sales)).book)

  expect(rows).toHaveLength(total)
  expect(rows[0]?.[t.salesHistory.returnState]?.v).toBe(t.salesHistory.returnStatuses.FULL)
  expect(rows.at(-1)?.[t.salesHistory.invoiceNo]?.v).toBe('HD149')
})
