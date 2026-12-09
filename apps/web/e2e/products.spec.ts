import { expect, test, type Page } from '@playwright/test'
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
