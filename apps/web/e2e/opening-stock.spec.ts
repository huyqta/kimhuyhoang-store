import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const PRODUCT = 'Bút chì tồn đầu kỳ E2E'
const CODE = 'BUTCHIE2E'
const WAREHOUSE = 'Kho cửa hàng 2'
const COLUMNS = t.openingStock.columns

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

const workbook = (rows: unknown[][]) => {
  const book = XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(rows), 'Sheet1')
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

const pickSheet = (page: Page, rows: unknown[][]) =>
  page
    .getByLabel(t.openingStock.file)
    .setInputFiles({ name: 'ton.xlsx', mimeType: 'application/vnd.ms-excel', buffer: workbook(rows) })

/** Tạo hàng qua API với mã riêng: tạo bằng giao diện sẽ tiêu một mã tự sinh mà products.spec.ts đang chờ. */
async function createProduct(page: Page) {
  const response = await page.request.post('/api/v1/products', {
    headers: origin(page),
    data: {
      code: CODE,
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

const readItems = async <Item>(page: Page, path: string) =>
  ((await (await page.request.get(`/api/v1${path}`)).json()) as { items: Item[] }).items

const openingDocs = async (page: Page) =>
  (await readItems<{ reason: string }>(page, '/import-docs?limit=200')).filter(
    ({ reason }) => reason === 'OPENING_STOCK',
  )

test('Admin nhập tồn đầu kỳ từ Excel: dòng lỗi báo theo số dòng, gửi lại không tạo phiếu hai lần', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const productId = await createProduct(page)
  const before = (await openingDocs(page)).length
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.inventoryDocs })
    .click()
  await page.getByRole('link', { name: t.importDocs.openingStock }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.openingStock.title })).toBeVisible()

  await pickSheet(page, [['Cột lạ'], ['x']])
  await expect(page.getByRole('alert').filter({ hasText: t.openingStock.wrongTemplate })).toBeVisible()

  const header = [COLUMNS.code, COLUMNS.warehouse, COLUMNS.quantity, COLUMNS.costPrice]
  await pickSheet(page, [
    [...header, 'Cột thừa'],
    [CODE.toLowerCase(), WAREHOUSE, '12,5', '7.000', 'x'],
    ['KHONGCO', WAREHOUSE, 1, 1000],
    [CODE, 'Kho ma', 1, 1000],
    [CODE, WAREHOUSE, 3, 1000],
  ])
  await expect(
    page.getByRole('alert').filter({ hasText: t.openingStock.ignoredColumns('Cột thừa') }),
  ).toBeVisible()
  await expect(page.getByText(t.openingStock.validRows(1, 1))).toBeVisible()
  // R9: 12,5 × 7.000đ
  await expect(page.getByRole('definition').filter({ hasText: '87.500đ' })).toBeVisible()
  const problems = page.getByRole('list', { name: t.openingStock.invalidRows(3) })
  await expect(problems.getByRole('listitem')).toHaveText([
    t.openingStock.line(3, t.openingStock.problems.unknown(COLUMNS.code)),
    t.openingStock.line(4, t.openingStock.problems.unknown(COLUMNS.warehouse)),
    t.openingStock.line(5, t.openingStock.problems.duplicate(COLUMNS.code)),
  ])

  // Mất mạng ở lần gửi đầu rồi gửi lại: chỉ có một phiếu.
  let requests = 0
  await page.route('**/api/v1/import-docs', (route) => (++requests === 1 ? route.abort() : route.continue()))
  await button(page, t.openingStock.submit(1)).click()
  await expect(page.getByText(t.openingStock.interrupted(0, 1))).toBeVisible()
  // Đang dở: không chọn file khác được, để không mất id của phiếu.
  await expect(page.getByLabel(t.openingStock.file)).toBeDisabled()
  await button(page, t.openingStock.resend).click()
  await expect(page.getByRole('status').filter({ hasText: t.openingStock.done(1, 1) })).toBeVisible()
  await expect(page.getByLabel(t.openingStock.file)).toBeEnabled()
  await page.unrouteAll()

  expect(await openingDocs(page)).toHaveLength(before + 1)
  // Tồn đầu kỳ đặt giá vốn bằng giá trong file (R6: tồn cũ là 0).
  const [stored] = await readItems<{ costPrice: number }>(page, `/products?q=${CODE}`)
  expect(stored?.costPrice).toBe(7000)

  // F3: chọn lại đúng hàng đó thì máy chủ từ chối, không cộng tồn lần nữa.
  await pickSheet(page, [header, [CODE, WAREHOUSE, '12,5', '7.000']])
  await button(page, t.openingStock.submit(1)).click()
  await expect(page.getByRole('status').filter({ hasText: t.openingStock.done(0, 0) })).toBeVisible()
  await expect(page.getByRole('list', { name: t.openingStock.refused(1) })).toContainText(CODE)
  await expect(page.getByText(t.openingStock.reimportRefused)).toBeVisible()
  expect(await openingDocs(page)).toHaveLength(before + 1)

  const retired = await page.request.post(`/api/v1/products/${productId}/deactivate`, {
    headers: origin(page),
  })
  expect(retired.status()).toBe(204)
})
