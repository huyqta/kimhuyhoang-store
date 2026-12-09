import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const NAME = 'Cà phê rang xay'

const list = (page: Page) => page.getByRole('list', { name: t.nav.products })
const row = (page: Page, name: string) => list(page).getByRole('listitem').filter({ hasText: name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const save = (page: Page) => dialog(page).getByRole('button', { name: t.common.save }).click()

async function openProducts(page: Page) {
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.products })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.products })).toBeVisible()
}

async function addProduct(page: Page, name: string, fields: [label: string, value: string][]) {
  await button(page, t.products.add).click()
  await dialog(page).getByLabel(t.products.name).fill(name)
  for (const [label, value] of fields) await dialog(page).getByLabel(label).fill(value)
  await save(page)
}

const image = (page: Page, name: string) =>
  row(page, name).getByRole('img', { name: t.products.imageOf(name) })

const pickImage = (page: Page, name: string, buffer: Buffer) =>
  dialog(page).getByLabel(t.products.image).setInputFiles({ name, mimeType: 'image/png', buffer })

/** Ảnh đã tải xong từ API và đã được thu nhỏ trước khi gửi (màn hình test rộng 1280 px). */
const expectLoaded = (page: Page, name: string) =>
  expect.poll(() => image(page, name).evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBe(800)

/** Đổi giá một cửa hàng qua API, như một máy khác làm trong lúc form đang mở. */
async function changeElsewhere(page: Page, storeName: string, salePrice: number) {
  const read = async (path: string) =>
    (await (await page.request.get(`/api/v1${path}`)).json()) as { items: { id: string; name: string }[] }
  const [product] = (await read(`/products?q=${encodeURIComponent(NAME)}`)).items
  const store = (await read('/stores')).items.find(({ name }) => name === storeName)
  const response = await page.request.patch(`/api/v1/products/${product?.id ?? ''}/store-prices`, {
    headers: { origin: new URL(page.url()).origin },
    data: { prices: [{ storeId: store?.id, salePrice }] },
  })
  expect(response.status()).toBe(200)
}

/** Thêm một cửa hàng đứng đầu danh sách mà không ghi vào dữ liệu dùng chung của các spec. */
const addStoreToResponses = (page: Page, name: string) =>
  page.route('**/api/v1/stores?*', async (route) => {
    const response = await route.fetch()
    const body = (await response.json()) as { items: object[] }
    const added = { ...body.items[0], id: 'e2e-store', name }
    await route.fulfill({ response, json: { ...body, items: [added, ...body.items] } })
  })

const confirm = (page: Page, action: string) =>
  dialog(page).getByRole('button', { name: action, exact: true }).click()

test('Admin thêm, tìm, sửa, ngừng, xoá hàng hoá; nhân viên chỉ xem, không thấy giá vốn', async ({
  page,
  browser,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await openProducts(page)

  await addProduct(page, NAME, [
    [t.products.unit, 'gói'],
    [t.products.salePrice, '25.000'],
    [t.products.initialCostPrice, '18000'],
    [t.products.minStock, '2,5'],
  ])
  await expect(row(page, NAME)).toContainText('SP000001')
  await expect(row(page, NAME)).toContainText(t.products.salePriceOf('25.000đ', 'gói'))
  await expect(row(page, NAME)).toContainText(t.products.costPriceOf('18.000đ'))
  await expect(row(page, NAME)).toContainText(t.products.minStockOf('2,5', 'gói'))

  // Trùng mã: báo lỗi và giữ hộp thoại.
  await addProduct(page, 'Trà sen', [
    [t.products.code, 'sp000001'],
    [t.products.unit, 'hộp'],
  ])
  await expect(dialog(page).getByRole('alert')).toBeVisible()
  await dialog(page).getByLabel(t.products.code).fill('')
  await save(page)
  await expect(row(page, 'Trà sen')).toContainText('SP000002')

  // Gõ không dấu vẫn ra.
  await page.getByLabel(t.products.search).fill('ca phe')
  await expect(row(page, 'Trà sen')).toHaveCount(0)
  await expect(row(page, NAME)).toBeVisible()
  await page.getByLabel(t.products.search).fill('')

  // Chưa nhập kho nên hàng có mức tối thiểu là sắp hết.
  await page.getByLabel(t.products.lowStock).check()
  await expect(row(page, 'Trà sen')).toHaveCount(0)
  await expect(row(page, NAME)).toBeVisible()
  await page.getByLabel(t.products.lowStock).uncheck()

  await button(page, t.products.edit(NAME)).click()
  await expect(dialog(page).getByLabel(t.products.initialCostPrice)).toHaveCount(0)
  await dialog(page).getByLabel(t.products.salePrice).fill('27.000')
  await save(page)
  await expect(row(page, NAME)).toContainText(t.products.salePriceOf('27.000đ', 'gói'))

  await button(page, t.products.edit(NAME)).click()
  await pickImage(page, 'hong.png', Buffer.from('khong phai anh'))
  await expect(dialog(page).getByRole('alert')).toHaveText(t.products.imageUnreadable)
  await pickImage(page, 'anh.png', await page.screenshot())
  await expect(button(page, t.products.removeImage)).toBeVisible()
  await expect(dialog(page).getByRole('alert')).toHaveCount(0)
  await dialog(page).getByRole('button', { name: t.common.close }).click()
  await expectLoaded(page, NAME)

  await button(page, t.products.deactivate(NAME)).click()
  await confirm(page, t.common.deactivate)
  await expect(row(page, NAME)).toHaveCount(0)
  await page.getByLabel(t.products.status).selectOption('inactive')
  await expect(row(page, NAME)).toContainText(t.products.inactive)
  await button(page, t.products.activate(NAME)).click()
  await confirm(page, t.common.reactivate)
  await expect(row(page, NAME)).toHaveCount(0)
  await page.getByLabel(t.products.status).selectOption('active')
  await expect(row(page, NAME)).toBeVisible()

  // Hai cửa hàng bán cùng món với giá khác nhau; Admin đang làm việc ở cửa hàng 1.
  const priceAt = (store: string) => dialog(page).getByLabel(t.products.priceAt(store))
  const openStorePrices = async () => {
    await button(page, t.products.edit(NAME)).click()
    await dialog(page).getByRole('tab', { name: t.products.storePricesTab }).click()
  }
  await openStorePrices()
  await priceAt(STORES.first.name).fill('29.000')
  await priceAt(STORES.second.name).fill('31.000')
  await save(page)
  await expect(row(page, NAME)).toContainText(t.products.salePriceOf('29.000đ', 'gói'))
  await expect(row(page, NAME)).toContainText(t.products.basePriceOf('27.000đ'))

  const other = await browser.newPage()
  await logIn(other, ACCOUNTS.twoStores.username)
  await pickStore(other, STORES.second.name)
  await openProducts(other)
  await expect(row(other, NAME)).toContainText(t.products.salePriceOf('31.000đ', 'gói'))
  await other.close()

  const staff = await browser.newPage()
  await logIn(staff, ACCOUNTS.oneStore.username)
  await openProducts(staff)
  await expect(row(staff, NAME)).toContainText(t.products.salePriceOf('29.000đ', 'gói'))
  await expect(row(staff, NAME)).not.toContainText('31.000đ')
  await expect(row(staff, NAME)).not.toContainText('18.000đ')
  await expectLoaded(staff, NAME)
  await expect(button(staff, t.products.add)).toHaveCount(0)
  await expect(list(staff).getByRole('button')).toHaveCount(0)
  await staff.close()

  // Bỏ trống thì quay về giá chung. Chỉ ô đã sửa được gửi đi, nên giá người khác vừa đổi còn nguyên.
  await openStorePrices()
  await expect(priceAt(STORES.first.name)).toHaveValue('29.000')
  await changeElsewhere(page, STORES.second.name, 33_000)
  await priceAt(STORES.first.name).fill('')
  await save(page)
  await expect(row(page, NAME)).toContainText(t.products.salePriceOf('27.000đ', 'gói'))
  await expect(row(page, NAME)).not.toContainText(t.products.basePriceOf('27.000đ'))

  await openStorePrices()
  await expect(priceAt(STORES.second.name)).toHaveValue('33.000')
  await dialog(page).getByRole('button', { name: t.common.close }).click()

  // Danh sách cửa hàng đổi giữa hai lần mở: form dựng theo danh sách mới, giá vẫn đúng cửa hàng.
  await addStoreToResponses(page, 'Cửa hàng mới')
  await openStorePrices()
  await expect(priceAt('Cửa hàng mới')).toHaveValue('')
  await expect(priceAt(STORES.second.name)).toHaveValue('33.000')
  await dialog(page).getByRole('button', { name: t.common.close }).click()
  await page.unrouteAll()

  await button(page, t.products.edit(NAME)).click()
  await button(page, t.products.removeImage).click()
  await expect(button(page, t.products.removeImage)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: t.common.close }).click()
  await expect(image(page, NAME)).toHaveCount(0)

  for (const name of [NAME, 'Trà sen']) {
    await button(page, t.products.remove(name)).click()
    await confirm(page, t.common.delete)
    await expect(row(page, name)).toHaveCount(0)
  }
  await expect(page.getByText(t.products.empty)).toBeVisible()
})

const IMPORTED = 'Nhập mẫu'
const COLUMNS = t.productImport.columns

const workbook = (rows: unknown[][]) => {
  const book = XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(rows), 'Sheet1')
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

const pickSheet = (page: Page, rows: unknown[][]) =>
  dialog(page)
    .getByLabel(t.productImport.file)
    .setInputFiles({ name: 'hang.xlsx', mimeType: 'application/vnd.ms-excel', buffer: workbook(rows) })

/** Dọn qua API: các spec dùng chung dữ liệu. */
async function deleteImported(page: Page) {
  const headers = { origin: new URL(page.url()).origin }
  const query = `/api/v1/products?limit=200&q=${encodeURIComponent(IMPORTED)}`
  for (;;) {
    const { items } = (await (await page.request.get(query)).json()) as { items: { id: string }[] }
    if (items.length === 0) return
    for (const { id } of items) {
      expect((await page.request.delete(`/api/v1/products/${id}`, { headers })).status()).toBe(204)
    }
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
  const bad = [
    ['', `${IMPORTED} sai giá`, 'cái', 'mười nghìn', 0, ''],
    ['', `${IMPORTED} sai nhóm`, 'cái', 1000, 0, 'Nhóm không có'],
  ]
  const header = [COLUMNS.code, COLUMNS.name, COLUMNS.unit, COLUMNS.salePrice, COLUMNS.minStock]
  await pickSheet(page, [[...header, COLUMNS.category], ...good, ...bad])

  await expect(dialog(page)).toContainText(t.productImport.validRows(1000))
  const problems = dialog(page).getByRole('list', { name: t.productImport.invalidRows(2) })
  await expect(problems.getByRole('listitem')).toHaveText([
    t.productImport.line(1002, t.productImport.problems.invalid(COLUMNS.salePrice)),
    t.productImport.line(1003, t.productImport.problems.unknownCategory(COLUMNS.category)),
  ])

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

  await page.getByLabel(t.products.search).fill('nhap mau 0999')
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(row(page, `${IMPORTED} 0999`)).toContainText(t.products.salePriceOf('12.000đ', 'cái'))
  await expect(row(page, `${IMPORTED} 0999`)).toContainText(t.products.minStockOf('2,5', 'cái'))

  const stored = await page.request.get(
    `/api/v1/products?limit=200&q=${encodeURIComponent(`${IMPORTED} 00`)}`,
  )
  expect(((await stored.json()) as { items: unknown[] }).items).toHaveLength(100)
  await deleteImported(page)
})
