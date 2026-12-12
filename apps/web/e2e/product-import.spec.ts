import { readFile } from 'node:fs/promises'
import type { Category } from '@kimhuyhoang/shared'
import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const table = (page: Page) => page.getByRole('table', { name: t.nav.products })
const row = (page: Page, name: string) => table(page).getByRole('row').filter({ hasText: name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')

async function openProducts(page: Page) {
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.products })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.products })).toBeVisible()
}

const IMPORTED = 'Nhập mẫu'
const GROUP = 'Nhóm nhập mẫu'
const COLUMNS = t.productImport.columns

const workbook = (rows: unknown[][]) => {
  const book = XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(rows), 'Sheet1')
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

const pickSheet = (page: Page, rows: unknown[][]) =>
  dialog(page)
    .getByLabel(t.productImport.file)
    .setInputFiles({ name: 'hang.xlsx', mimeType: 'application/vnd.ms-excel', buffer: workbook(rows) })

const readItems = async <Item>(page: Page, path: string) =>
  ((await (await page.request.get(`/api/v1${path}`)).json()) as { items: Item[] }).items

async function remove(page: Page, path: string) {
  const headers = { origin: new URL(page.url()).origin }
  expect((await page.request.delete(`/api/v1${path}`, { headers })).status()).toBe(204)
}

/** Dọn qua API: các spec dùng chung dữ liệu. */
async function deleteAll(page: Page, resource: string, query: string) {
  for (;;) {
    const items = await readItems<{ id: string }>(page, query)
    if (items.length === 0) return
    for (const { id } of items) await remove(page, `${resource}/${id}`)
  }
}

test('Admin nhập 1.000 hàng từ file Excel; dòng lỗi được báo theo số dòng', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await openProducts(page)
  await button(page, t.productImport.open).click()

  const downloading = page.waitForEvent('download')
  await button(page, t.productImport.template).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe(t.productImport.templateFile)
  const template = XLSX.read(await readFile(await download.path()))
  const [headings = []] = XLSX.utils.sheet_to_json<string[]>(
    template.Sheets[t.productImport.sheetName] ?? {},
    { header: 1 },
  )
  expect(headings).toContain(`${COLUMNS.name}*`)

  await pickSheet(page, [['Cột lạ'], ['x']])
  await expect(dialog(page).getByRole('alert')).toHaveText(t.productImport.wrongTemplate)

  const good = Array.from({ length: 1000 }, (_, index) => [
    index === 0 ? 'E2E-1' : '',
    `${IMPORTED} ${String(index).padStart(4, '0')}`,
    'cái',
    12_000,
    2.5,
    '',
  ])
  // Tìm trên lưới khớp chuỗi con ở cả mã, nên hàng dùng để tìm có tên không chứa chữ số.
  const last = `${IMPORTED} cuối`
  good[999]?.splice(1, 1, last)
  // Hai dòng đầu thuộc nhóm chưa có: nhóm được tạo khi nhập.
  good[0]?.splice(5, 1, `${GROUP} > Con`)
  good[1]?.splice(5, 1, GROUP.toUpperCase())
  const bad = [['', `${IMPORTED} sai giá`, 'cái', 'mười nghìn', 0, 'Nhóm của dòng lỗi']]
  const header = [COLUMNS.code, COLUMNS.name, COLUMNS.unit, COLUMNS.salePrice, COLUMNS.minStock]
  await pickSheet(page, [[...header, COLUMNS.category], ...good, ...bad])

  await expect(dialog(page)).toContainText(t.productImport.validRows(1000))
  const problems = dialog(page).getByRole('list', { name: t.productImport.invalidRows(1) })
  await expect(problems.getByRole('listitem')).toHaveText([
    t.productImport.line(1002, t.productImport.problems.invalid(COLUMNS.salePrice)),
  ])
  const added = dialog(page).getByRole('list', { name: t.productImport.newCategories(2) })
  await expect(added.getByRole('listitem')).toHaveText([GROUP, `${GROUP} > Con`])

  // Mất mạng ở lô thứ hai, gửi lại: lô đầu không bị nhập hai lần.
  let requests = 0
  await page.route('**/api/v1/products/import', (route) =>
    ++requests === 2 ? route.abort() : route.continue(),
  )
  await button(page, t.productImport.submit(1000)).click()
  await expect(dialog(page)).toContainText(t.productImport.interrupted(200))
  // Đang dở: không đóng được và không chọn file khác, để không mất id của các dòng.
  await page.keyboard.press('Escape')
  await dialog(page).getByRole('button', { name: t.common.close }).click()
  await expect(dialog(page).getByLabel(t.productImport.file)).toBeDisabled()
  await button(page, t.productImport.resend).click()
  await expect(dialog(page).getByRole('status')).toHaveText(t.productImport.done(1000))
  // Nhập xong thì không còn lời "sẽ tạo".
  await expect(added).toHaveCount(0)
  await expect(dialog(page).getByLabel(t.productImport.file)).toBeEnabled()
  await page.unrouteAll()

  // Bỏ phần còn lại thì chọn file khác và đóng được.
  await page.route('**/api/v1/products/import', (route) => route.abort())
  await pickSheet(page, [
    [...header, 'Gia ban'],
    ['', `${IMPORTED} bỏ dở`, 'cái', 1000, 0, 1],
  ])
  await expect(dialog(page)).toContainText(t.productImport.ignoredColumns('Gia ban'))
  await button(page, t.productImport.submit(1)).click()
  await button(page, t.productImport.abandon).click()
  await expect(dialog(page).getByLabel(t.productImport.file)).toBeEnabled()
  await expect(button(page, t.productImport.resend)).toHaveCount(0)
  await page.unrouteAll()

  await pickSheet(page, [header, ['e2e-1', `${IMPORTED} trùng mã`, 'cái', 1000, 0]])
  await button(page, t.productImport.submit(1)).click()
  await expect(dialog(page).getByRole('status')).toHaveText(t.productImport.done(0))
  await expect(dialog(page)).toContainText(
    t.productImport.line(2, t.productImport.rejected.DUPLICATE_PRODUCT_CODE),
  )
  await dialog(page).getByRole('button', { name: t.common.close }).click()

  await page.getByLabel(t.products.search).fill('nhap mau cuoi')
  // Một dòng tiêu đề và một dòng hàng.
  await expect(table(page).getByRole('row')).toHaveCount(2)
  await expect(row(page, last)).toContainText('12.000đ/cái')
  await expect(row(page, last)).toContainText('2,5 cái')

  const stored = await readItems(page, `/products?limit=200&q=${encodeURIComponent(`${IMPORTED} 00`)}`)
  expect(stored).toHaveLength(100)
  // Nhóm được tạo đúng một lần dù đã gửi lại, và hàng nằm đúng nhóm.
  const groups = await readItems<Category>(page, '/categories?limit=200')
  const parent = groups.find(({ name }) => name === GROUP)
  const child = groups.find(({ name }) => name === 'Con')
  expect(groups).toHaveLength(2)
  expect(child?.parentId).toBe(parent?.id)
  const [first] = await readItems<{ categoryId: string }>(page, '/products?q=E2E-1')
  expect(first?.categoryId).toBe(child?.id)

  await deleteAll(page, '/products', `/products?limit=200&q=${encodeURIComponent(IMPORTED)}`)
  // Con trước cha.
  for (const group of [child, parent]) {
    await remove(page, `/categories/${group?.id ?? ''}`)
  }
})
