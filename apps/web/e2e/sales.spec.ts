// Tên file đứng sau products.spec.ts: spec đó đòi danh sách hàng trống.
import { formatVnDateTime, newUuid } from '@kimhuyhoang/shared'
import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const PEN = { code: 'POSBUT', barcode: '8930000000017', name: 'Bút bán hàng E2E', salePrice: 5000 }
const BOOK = { code: 'POSVO', barcode: '8930000000024', name: 'Vở bán hàng E2E', salePrice: 12_000 }
const RULER = { code: 'POSTHUOC', barcode: '', name: 'Thước bán hàng E2E', salePrice: 7000 }
const DEBTOR = { name: 'Khách nợ POS E2E', phone: '0911222333' }

const post = (page: Page, path: string, data: unknown) =>
  page.request.post(`/api/v1${path}`, { headers: { origin: new URL(page.url()).origin }, data })

const search = (page: Page) => page.getByRole('combobox', { name: t.pos.search })
const cartLine = (page: Page, name: string) =>
  page.getByRole('list', { name: t.pos.cart }).getByRole('listitem', { name })
const total = (page: Page) => page.getByRole('status', { name: t.pos.total })
const savedNotice = (page: Page) => page.getByRole('status').filter({ hasText: 'HD-CH01-' })

/** Gõ rồi Enter, đúng như máy quét mã vạch. */
async function scan(page: Page, text: string) {
  await expect(search(page)).toBeFocused()
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
}

async function openPos(page: Page) {
  await logIn(page, ACCOUNTS.oneStore.username)
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.pos, exact: true })
    .click()
  await expect(search(page)).toBeFocused()
}

async function stockOf(page: Page, code: string) {
  const response = await page.request.get('/api/v1/pos/catalog')
  const { items } = (await response.json()) as { items: { code: string; stock: number }[] }
  return items.find((item) => item.code === code)?.stock
}

async function debtOf(page: Page) {
  const response = await page.request.get(`/api/v1/customers?q=${DEBTOR.phone}`)
  const { items } = (await response.json()) as { items: { debtBalance: number }[] }
  return items[0]?.debtBalance ?? Number.NaN
}

/** Ba mặt hàng, mỗi thứ 10 cái trong kho bán hàng của cửa hàng 1, và một khách được nợ. */
test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage()
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await expect(page.getByRole('navigation', { name: t.nav.label })).toBeVisible()

  const ids: string[] = []
  for (const product of [PEN, BOOK, RULER]) {
    const created = await post(page, '/products', {
      ...product,
      categoryId: null,
      unit: 'cái',
      costPrice: 1000,
      minStock: 0,
      note: '',
    })
    expect(created.status()).toBe(201)
    ids.push(((await created.json()) as { id: string }).id)
  }
  const catalog = await page.request.get('/api/v1/pos/catalog')
  const { warehouseId } = (await catalog.json()) as { warehouseId: string }
  const imported = await post(page, '/import-docs', {
    id: crypto.randomUUID(),
    warehouseId,
    reason: 'OPENING_STOCK',
    supplierName: '',
    note: '',
    status: 'DONE',
    items: ids.map((productId) => ({ productId, quantity: 10_000, unitPrice: 1000 })),
  })
  expect(imported.status()).toBe(201)
  const customer = await post(page, '/customers', {
    ...DEBTOR,
    address: '',
    groupName: '',
    note: '',
    debtLimit: 1_000_000,
  })
  expect(customer.status()).toBe(201)
  await page.close()
})

test('nhân viên bán đơn 3 món hoàn toàn bằng bàn phím', async ({ page }) => {
  await openPos(page)

  await scan(page, PEN.barcode)
  // Quét lại cùng mã thì tăng số lượng.
  await scan(page, PEN.barcode)
  await expect(cartLine(page, PEN.name).getByLabel(t.pos.quantity)).toHaveValue('2')
  // Gõ tên không dấu.
  await scan(page, 'vo ban')
  await scan(page, RULER.code.toLowerCase())
  await expect(total(page)).toHaveText('29.000đ')

  // Chỉ trùng phần đầu của mã thì Enter không đoán.
  await scan(page, PEN.barcode.slice(0, -1))
  await expect(total(page)).toHaveText('29.000đ')
  await search(page).fill('')

  // Sửa số lượng xong bấm Enter là quét tiếp được.
  await cartLine(page, RULER.name).getByLabel(t.pos.quantity).focus()
  await page.keyboard.press('Enter')
  await expect(search(page)).toBeFocused()

  await page.getByLabel(t.pos.cashGiven).focus()
  await page.keyboard.type('50000')
  await expect(page.getByLabel(t.pos.summary)).toContainText('21.000đ')
  await page.keyboard.press('F9')

  await expect(savedNotice(page)).toContainText('29.000đ')
  await expect(savedNotice(page)).toContainText(t.pos.giveChange('21.000đ'))
  // Giỏ trống, con trỏ về ô tìm để bán đơn tiếp.
  await expect(page.getByRole('list', { name: t.pos.cart })).toHaveCount(0)
  await expect(search(page)).toBeFocused()
  await expect.poll(() => stockOf(page, PEN.code)).toBe(8000)
})

test('sửa giỏ, cảnh báo vượt tồn và ghi nợ cho khách', async ({ page }) => {
  await openPos(page)
  await scan(page, BOOK.barcode)
  const line = cartLine(page, BOOK.name)

  await line.getByLabel(t.pos.quantity).fill('50')
  await expect(line.getByText(t.pos.overStock)).toBeVisible()
  await line.getByLabel(t.pos.quantity).fill('2')
  await expect(line.getByText(t.pos.overStock)).toHaveCount(0)
  await line.getByLabel(t.pos.lineDiscount).fill('4000')
  await page.getByLabel(t.pos.orderDiscount).fill('5000')
  await expect(total(page)).toHaveText('15.000đ')

  // Số chuyển khoản gõ sai thì chặn, không âm thầm tính là thu tiền mặt.
  await page.getByLabel(t.pos.transfer).fill('15,000')
  await expect(page.getByText(t.pos.paymentInvalid)).toBeVisible()
  await expect(page.getByRole('button', { name: t.pos.pay })).toBeDisabled()
  // Đang đứng trên một nút mà quét thì mã vẫn vào ô tìm.
  await page.getByRole('button', { name: t.pos.transferAll }).click()
  await page.keyboard.type(PEN.barcode)
  await page.keyboard.press('Enter')
  await expect(cartLine(page, PEN.name)).toBeVisible()
  await page.getByRole('button', { name: t.pos.removeLine(PEN.name) }).click()
  await page.getByLabel(t.pos.transfer).fill('')

  // Khách lẻ trả thiếu thì không thanh toán được.
  await page.getByLabel(t.pos.cashGiven).fill('5000')
  await expect(page.getByText(t.pos.debtNeedsCustomer)).toBeVisible()
  await expect(page.getByRole('button', { name: t.pos.pay })).toBeDisabled()

  await page.getByLabel(t.customers.search).fill(DEBTOR.phone)
  await page.getByRole('button', { name: t.customers.pick(DEBTOR.name) }).click()
  await expect(page.getByRole('region', { name: t.customers.selected })).toContainText(
    t.customers.debtOf('0đ'),
  )
  await expect(page.getByLabel(t.pos.summary)).toContainText('10.000đ')
  await page.getByRole('button', { name: t.pos.pay }).click()

  await expect(savedNotice(page)).toContainText('15.000đ')

  // In hoá đơn vừa bán ở tab mới.
  const opening = page.waitForEvent('popup')
  await savedNotice(page).getByRole('link', { name: t.print.open }).click()
  const printPage = await opening
  const k80 = printPage.getByRole('article', { name: t.print.papers.k80 })
  await expect(k80).toContainText(STORES.first.name)
  await expect(k80).toContainText('HD-CH01-')
  await expect(k80).toContainText(t.print.customer(DEBTOR.name))
  await expect(k80.getByRole('listitem')).toContainText(BOOK.name)
  const totals = k80.getByLabel(t.print.totals)
  await expect(totals).toContainText(`${t.print.total}15.000đ`)
  await expect(totals).toContainText(`${t.print.paid}5.000đ`)
  await expect(totals).toContainText(`${t.print.debtBefore}0đ`)
  await expect(totals).toContainText(`${t.print.debtAfter}10.000đ`)

  await printPage.getByRole('radio', { name: t.print.papers.a5 }).check()
  const a5 = printPage.getByRole('article', { name: t.print.papers.a5 })
  await expect(a5.getByRole('row').filter({ hasText: BOOK.name })).toContainText('20.000đ')
  // In lại sau này: tải lại trang vẫn ra hoá đơn đó, đúng khổ đã chọn.
  await printPage.reload()
  await expect(a5).toContainText(`${t.print.debtAfter}10.000đ`)
  // Bản in chỉ có tờ hoá đơn, không có nút.
  await printPage.emulateMedia({ media: 'print' })
  await expect(a5).toBeVisible()
  await expect(printPage.getByRole('button', { name: t.print.print })).toBeHidden()
})

test('R13: mất mạng sau khi máy chủ đã lưu, gửi lại chỉ có một hoá đơn', async ({ page }) => {
  await openPos(page)
  const before = (await stockOf(page, RULER.code)) ?? 0
  await scan(page, RULER.code)
  const sent: string[] = []
  await page.route('**/api/v1/invoices', async (route) => {
    sent.push((route.request().postDataJSON() as { id: string }).id)
    if (sent.length > 1) return route.continue()
    // Máy chủ nhận và lưu, nhưng trình duyệt không nhận được trả lời.
    await route.fetch()
    return route.abort()
  })

  await page.keyboard.press('F9')

  await expect(page.getByText(t.pos.resendHint)).toBeVisible()
  // Giỏ bị khoá: sửa lúc này sẽ mất khi máy chủ trả lại đơn đã lưu.
  await expect(cartLine(page, RULER.name).getByLabel(t.pos.quantity)).toBeDisabled()
  // Sang trang khác rồi quay lại: vẫn là đơn đó, vẫn chỉ gửi lại được.
  const menu = page.getByRole('navigation', { name: t.nav.label })
  await menu.getByRole('link', { name: t.nav.customers }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.customers })).toBeVisible()
  await menu.getByRole('link', { name: t.nav.pos, exact: true }).click()
  await expect(cartLine(page, RULER.name)).toBeVisible()
  await page.getByRole('button', { name: t.pos.resend }).click()

  await expect(savedNotice(page)).toContainText('7.000đ')
  expect(sent).toHaveLength(2)
  expect(sent[1]).toBe(sent[0])
  expect(await stockOf(page, RULER.code)).toBe(before - 1000)
})

const historyRow = (page: Page, invoiceNo: string) => page.getByRole('row').filter({ hasText: invoiceNo })

const openHistory = (page: Page) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name: t.nav.sales }).click()

test('lịch sử bán hàng: lọc, xem chi tiết, in lại; Admin lọc theo người bán', async ({ page, browser }) => {
  await openPos(page)
  await scan(page, RULER.code)
  await page.keyboard.press('F9')
  await expect(savedNotice(page)).toContainText('7.000đ')
  const invoiceNo = /HD-CH01-[\d-]+\d/.exec(await savedNotice(page).innerText())?.[0] ?? ''
  // Chuỗi rỗng sẽ khớp mọi dòng của bảng.
  expect(invoiceNo).not.toBe('')

  // F6: mở lịch sử không được tải cả danh sách khách.
  const customerLists: string[] = []
  page.on('request', (request) => {
    if (/\/api\/v1\/customers(\?|$)/.test(request.url())) customerLists.push(request.url())
  })
  await openHistory(page)
  await expect(historyRow(page, invoiceNo)).toContainText('7.000đ')
  await expect(historyRow(page, invoiceNo)).toContainText(t.customers.walkIn)
  await expect(page.getByLabel(t.salesHistory.seller)).toHaveCount(0)
  expect(customerLists).toEqual([])

  const status = page.getByLabel(t.table.status, { exact: true })
  await status.selectOption('CANCELLED')
  await expect(page.getByText(t.salesHistory.emptyFiltered)).toBeVisible()
  await status.selectOption('')
  await page.getByLabel(t.customers.search).fill(DEBTOR.phone)
  await page.getByRole('button', { name: t.customers.pick(DEBTOR.name) }).click()
  const picked = page.getByText(t.salesHistory.customerFilter(DEBTOR.name))
  await expect(picked).toBeVisible()
  await expect(historyRow(page, invoiceNo)).toHaveCount(0)
  // Còn lại đơn ghi nợ của khách này (bán ở test trước).
  await expect(page.getByRole('row').filter({ hasText: DEBTOR.name }).first()).toBeVisible()
  // Bộ lọc nằm trên URL nên tải lại vẫn còn.
  await page.reload()
  await expect(picked).toBeVisible()

  // Không tải được tên khách đang lọc thì báo lỗi, bấm thử lại thì hết.
  await page.route('**/api/v1/customers/*', (route) => route.abort())
  await page.reload()
  const retry = page.getByRole('button', { name: t.common.retry })
  await expect(retry).toBeVisible({ timeout: 15_000 })
  await page.unroute('**/api/v1/customers/*')
  await retry.click()
  await expect(picked).toBeVisible()

  await page.getByRole('button', { name: t.customers.clear }).click()
  await expect(historyRow(page, invoiceNo)).toBeVisible()

  await page.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const detail = page.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  await expect(detail.getByRole('row').filter({ hasText: RULER.name })).toContainText('7.000đ')

  const opening = page.waitForEvent('popup')
  await detail.getByRole('link', { name: t.salesHistory.reprint }).click()
  const printPage = await opening
  await expect(printPage.getByRole('button', { name: t.print.print })).toBeVisible()
  await expect(printPage.getByRole('article')).toContainText(invoiceNo)

  // Admin thấy đơn của nhân viên và lọc được theo người bán.
  const adminPage = await browser.newPage()
  await logIn(adminPage, ACCOUNTS.admin.username)
  await pickStore(adminPage, STORES.first.name)
  await openHistory(adminPage)
  await expect(historyRow(adminPage, invoiceNo)).toBeVisible()
  await adminPage
    .getByLabel(t.salesHistory.seller, { exact: true })
    .selectOption({ label: ACCOUNTS.admin.fullName })
  await expect(historyRow(adminPage, invoiceNo)).toHaveCount(0)
  await adminPage.close()
})

test('R5: Admin huỷ hoá đơn ghi nợ, tồn và dư nợ trở về như trước khi bán', async ({ page, browser }) => {
  await openPos(page)
  const stockBefore = (await stockOf(page, BOOK.code)) ?? 0
  const debtBefore = await debtOf(page)
  await scan(page, BOOK.code)
  await page.getByLabel(t.pos.cashGiven).fill('0')
  await page.getByLabel(t.customers.search).fill(DEBTOR.phone)
  await page.getByRole('button', { name: t.customers.pick(DEBTOR.name) }).click()
  await page.getByRole('button', { name: t.pos.pay }).click()
  await expect(savedNotice(page)).toContainText('12.000đ')
  const invoiceNo = /HD-CH01-[\d-]+\d/.exec(await savedNotice(page).innerText())?.[0] ?? ''
  expect(invoiceNo).not.toBe('')
  expect(await debtOf(page)).toBe(debtBefore + 12_000)

  // Nhân viên xem được hoá đơn nhưng không có nút huỷ.
  await openHistory(page)
  await page.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const staffDetail = page.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  await expect(staffDetail.getByRole('link', { name: t.salesHistory.reprint })).toBeVisible()
  await expect(staffDetail.getByRole('button', { name: t.salesHistory.cancel })).toHaveCount(0)

  const adminPage = await browser.newPage()
  await logIn(adminPage, ACCOUNTS.admin.username)
  await pickStore(adminPage, STORES.first.name)
  await openHistory(adminPage)
  await adminPage.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const detail = adminPage.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  await detail.getByRole('button', { name: t.salesHistory.cancel }).click()
  const dialog = adminPage.getByRole('dialog', { name: t.salesHistory.cancel })
  const confirm = dialog.getByRole('button', { name: t.salesHistory.cancel })
  // Chưa ghi lý do thì chưa huỷ được.
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel(t.cancelDoc.reason).fill('Nhập nhầm khách')
  await confirm.click()

  await expect(detail.getByText(t.print.cancelled)).toBeVisible()
  await expect(detail.getByRole('button', { name: t.salesHistory.cancel })).toHaveCount(0)
  await detail.getByRole('button', { name: t.common.close }).click()
  await expect(historyRow(adminPage, invoiceNo)).toContainText(t.salesHistory.statuses.CANCELLED)
  expect(await stockOf(adminPage, BOOK.code)).toBe(stockBefore)
  expect(await debtOf(adminPage)).toBe(debtBefore)
  await adminPage.close()
})

test('F5: lịch sử bán hàng cho biết hoá đơn đã trả một phần, rồi trả hết', async ({ page }) => {
  await openPos(page)
  await scan(page, PEN.barcode)
  await scan(page, PEN.barcode)
  await page.keyboard.press('F9')
  await expect(savedNotice(page)).toContainText('10.000đ')
  const invoiceNo = /HD-CH01-[\d-]+\d/.exec(await savedNotice(page).innerText())?.[0] ?? ''
  expect(invoiceNo).not.toBe('')
  await openHistory(page)
  const row = historyRow(page, invoiceNo)
  await expect(row).not.toContainText(t.salesHistory.returnStatuses.PARTIAL)

  await page.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const detail = page.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  const returnOne = async () => {
    await detail.getByRole('button', { name: t.salesHistory.returnGoods }).click()
    const form = page.getByRole('dialog', { name: t.salesHistory.returnGoods })
    await form.getByLabel(t.salesHistory.returnQuantity(PEN.name)).fill('1')
    await form.getByRole('button', { name: t.salesHistory.submitReturn }).click()
    await expect(form.getByRole('status')).toContainText('TH-CH01-')
    await form.getByRole('button', { name: t.common.close }).last().click()
    await expect(form).toBeHidden()
  }
  const close = () => detail.getByRole('button', { name: t.common.close }).click()

  await returnOne()
  await close()
  await expect(row).toContainText(t.salesHistory.returnStatuses.PARTIAL)
  await expect(row.getByRole('cell', { name: '5.000đ', exact: true })).toBeVisible()

  await page.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  await returnOne()
  await close()
  await expect(row).toContainText(t.salesHistory.returnStatuses.FULL)
})

test('F8: nợ ở cửa hàng 1, thu ở cửa hàng 2 rồi in phiếu; mất mạng gửi lại không thu hai lần (R13)', async ({
  page,
  browser,
}) => {
  await openPos(page)
  await scan(page, BOOK.code)
  await page.getByLabel(t.pos.cashGiven).fill('0')
  await page.getByLabel(t.customers.search).fill(DEBTOR.phone)
  await page.getByRole('button', { name: t.customers.pick(DEBTOR.name) }).click()
  await page.getByRole('button', { name: t.pos.pay }).click()
  await expect(savedNotice(page)).toContainText('12.000đ')
  const debtBefore = await debtOf(page)

  const collector = await browser.newPage()
  await logIn(collector, ACCOUNTS.twoStores.username)
  await pickStore(collector, STORES.second.name)
  await collector
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.customers })
    .click()
  const collect = collector.getByRole('button', { name: t.debtPayments.collect(DEBTOR.name) })
  await collect.click()
  const dialog = collector.getByRole('dialog', { name: t.debtPayments.title })
  await expect(dialog.getByText(t.debtPayments.store(STORES.second.name))).toBeVisible()

  // Thu vượt dư nợ thì báo lỗi, form vẫn sửa được.
  const amount = dialog.getByLabel(t.debtPayments.amount)
  await amount.fill(String(debtBefore + 1))
  await dialog.getByRole('button', { name: t.debtPayments.submit }).click()
  await expect(dialog.getByRole('alert')).toBeVisible()

  // Hoá đơn đang chọn bị thu hết ở nơi khác: báo ra và cho bỏ chọn, không kẹt form.
  const found = await collector.request.get(`/api/v1/customers?q=${DEBTOR.phone}`)
  const customerId = ((await found.json()) as { items: { id: string }[] }).items[0]?.id ?? ''
  const open = await collector.request.get(`/api/v1/customers/${customerId}/open-invoices`)
  const oldest = ((await open.json()) as { invoices: { id: string; remaining: number }[] }).invoices[0]
  await dialog.getByRole('checkbox').first().check()
  await amount.fill('1000')
  const elsewhere = await post(collector, '/debt-payments', {
    id: newUuid(),
    customerId,
    amount: oldest?.remaining,
    method: 'CASH',
    note: '',
    invoiceIds: [oldest?.id],
  })
  expect(elsewhere.status()).toBe(201)
  await dialog.getByRole('button', { name: t.debtPayments.submit }).click()
  await expect(dialog.getByText(t.debtPayments.invoicesGone)).toBeVisible()
  await dialog.getByRole('button', { name: t.debtPayments.dropGone }).click()

  // Thu hết phần nợ còn lại, để kiểm tra vẫn gửi lại được khi dư nợ trên danh sách đã về 0.
  const rest = await debtOf(page)
  expect(rest).toBe(debtBefore - (oldest?.remaining ?? 0))
  await amount.fill(String(rest))

  const sent: string[] = []
  await collector.route('**/api/v1/debt-payments', async (route) => {
    sent.push((route.request().postDataJSON() as { id: string }).id)
    if (sent.length > 1) return route.continue()
    // Máy chủ nhận và lưu, nhưng trình duyệt không nhận được trả lời.
    await route.fetch()
    return route.abort()
  })
  await dialog.getByRole('button', { name: t.debtPayments.submit }).click()
  await expect(dialog.getByText(t.debtPayments.resendHint)).toBeVisible()
  await expect(amount).toBeDisabled()
  // Đóng rồi mở lại: vẫn là phiếu đó, và rời trang vẫn bị hỏi trước.
  await dialog.getByRole('button', { name: t.common.close }).click()
  const asksBeforeLeaving = () =>
    collector.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
  expect(await asksBeforeLeaving()).toBe(true)
  await expect(
    collector.getByRole('row').filter({ hasText: DEBTOR.name }).getByText('0đ', { exact: true }),
  ).toBeVisible()
  await collect.click()
  await expect(amount).toBeDisabled()
  await dialog.getByRole('button', { name: t.debtPayments.resend }).click()

  await expect(dialog.getByRole('status')).toContainText('PT-CH02-')
  expect(sent).toHaveLength(2)
  expect(sent[1]).toBe(sent[0])
  expect(await debtOf(page)).toBe(0)
  expect(await asksBeforeLeaving()).toBe(false)

  const opening = collector.waitForEvent('popup')
  await dialog.getByRole('link', { name: t.debtPayments.print }).click()
  const printPage = await opening
  const receipt = printPage.getByRole('article')
  await expect(receipt).toContainText(STORES.second.name)
  await expect(receipt).toContainText('PT-CH02-')
  await expect(receipt).toContainText(DEBTOR.name)
  await expect(receipt.getByLabel(t.print.totals)).toContainText(`${t.print.debtAfter}0đ`)
  await collector.close()
})

test('trả hàng cho hoá đơn ghi nợ giảm đúng dư nợ; Admin huỷ phiếu trả thì trở lại', async ({
  page,
  browser,
}) => {
  await openPos(page)
  const stockBefore = (await stockOf(page, BOOK.code)) ?? 0
  const debtBefore = await debtOf(page)
  await scan(page, BOOK.code)
  await scan(page, BOOK.code)
  // Trả trước 5.000đ, nợ 19.000đ.
  await page.getByLabel(t.pos.cashGiven).fill('5000')
  await page.getByLabel(t.customers.search).fill(DEBTOR.phone)
  await page.getByRole('button', { name: t.customers.pick(DEBTOR.name) }).click()
  await page.getByRole('button', { name: t.pos.pay }).click()
  await expect(savedNotice(page)).toContainText('24.000đ')
  const invoiceNo = /HD-CH01-[\d-]+\d/.exec(await savedNotice(page).innerText())?.[0] ?? ''
  expect(invoiceNo).not.toBe('')

  await openHistory(page)
  await page.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const detail = page.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  await detail.getByRole('button', { name: t.salesHistory.returnGoods }).click()
  const dialog = page.getByRole('dialog', { name: t.salesHistory.returnGoods })
  const quantity = dialog.getByLabel(t.salesHistory.returnQuantity(BOOK.name))
  const submit = dialog.getByRole('button', { name: t.salesHistory.submitReturn })
  await expect(submit).toBeDisabled()
  await quantity.fill('3')
  await expect(dialog.getByText(t.salesHistory.returnTooMany)).toBeVisible()
  await expect(submit).toBeDisabled()
  await quantity.fill('2')
  // Trừ hết 19.000đ còn nợ, hoàn lại 5.000đ đã trả.
  await expect(dialog.getByRole('definition')).toHaveText(['24.000đ', '19.000đ', '5.000đ'])
  await submit.click()

  await expect(dialog.getByRole('status')).toContainText(t.salesHistory.returnSplit('19.000đ', '5.000đ'))
  await dialog.getByRole('button', { name: t.common.close }).last().click()
  await expect(detail.getByRole('region', { name: t.salesHistory.returns })).toContainText('TH-CH01-')
  // Trả hết rồi thì không trả thêm được.
  await expect(detail.getByRole('button', { name: t.salesHistory.returnGoods })).toBeDisabled()
  expect(await debtOf(page)).toBe(debtBefore)
  expect(await stockOf(page, BOOK.code)).toBe(stockBefore)
  // Nhân viên không có nút huỷ phiếu trả.
  await expect(detail.getByRole('button', { name: t.salesHistory.cancelReturn })).toHaveCount(0)

  const adminPage = await browser.newPage()
  await logIn(adminPage, ACCOUNTS.admin.username)
  await pickStore(adminPage, STORES.first.name)
  await openHistory(adminPage)
  await adminPage.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const adminDetail = adminPage.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  const returns = adminDetail.getByRole('region', { name: t.salesHistory.returns })
  // Còn phiếu trả thì chưa huỷ được hoá đơn.
  await expect(adminDetail.getByRole('button', { name: t.salesHistory.cancel, exact: true })).toHaveCount(0)
  await returns.getByRole('button', { name: /TH-CH01-/ }).click()
  const confirmDialog = adminPage.getByRole('dialog', { name: t.salesHistory.cancelReturn })
  await confirmDialog.getByLabel(t.cancelDoc.reason).fill('Nhập nhầm số lượng')
  await confirmDialog.getByRole('button', { name: t.salesHistory.cancelReturn }).click()

  await expect(returns).toContainText(t.salesHistory.statuses.CANCELLED)
  await expect(returns.getByRole('button')).toHaveCount(0)
  await expect(adminDetail.getByRole('button', { name: t.salesHistory.returnGoods })).toBeEnabled()
  await expect(adminDetail.getByRole('button', { name: t.salesHistory.cancel, exact: true })).toBeVisible()
  expect(await debtOf(page)).toBe(debtBefore + 19_000)
  expect(await stockOf(page, BOOK.code)).toBe(stockBefore - 2000)
  await adminPage.close()
})

test('F8: lọc khách đang nợ, xem sổ công nợ và thu hết nợ ngay trên danh sách', async ({ page }) => {
  const name = 'Khách sổ nợ E2E'
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await expect(page.getByRole('navigation', { name: t.nav.label })).toBeVisible()
  const created = await post(page, '/customers', {
    name,
    phone: '0911222444',
    address: '',
    groupName: '',
    note: '',
    debtLimit: 1_000_000,
  })
  const { id: customerId } = (await created.json()) as { id: string }
  const catalog = await page.request.get('/api/v1/pos/catalog')
  const { items } = (await catalog.json()) as { items: { id: string; code: string }[] }
  const sold = await post(page, '/invoices', {
    id: newUuid(),
    customerId,
    items: [
      {
        productId: items.find((item) => item.code === PEN.code)?.id,
        quantity: 1000,
        unitPrice: 5000,
        discount: 0,
      },
    ],
    discount: 0,
    paidCash: 0,
    paidTransfer: 0,
  })
  expect(sold.status()).toBe(201)

  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.customers })
    .click()
  await page.getByRole('tab', { name: t.debt.owingTab }).click()
  const debtors = page.getByRole('table', { name: t.debt.debtors })
  const row = debtors.getByRole('row').filter({ hasText: name })
  await expect(row).toContainText(t.debt.ages.UP_TO_30)

  await page.getByLabel(t.debt.store, { exact: true }).selectOption({ label: STORES.first.name })
  await page.getByLabel(t.debt.minAmount).fill('5000')
  await page.getByLabel(t.debt.maxAmount).fill('5000')
  await expect(row).toContainText('5.000đ')
  await page.getByLabel(t.debt.age).selectOption({ label: t.debt.ages.OVER_60 })
  await expect(row).toHaveCount(0)
  await page.getByLabel(t.debt.age).selectOption({ label: t.debt.allAges })

  await row.getByRole('button', { name: t.debt.openLedger(name) }).click()
  const ledger = page.getByRole('dialog', { name: t.debt.ledgerTitle(name) })
  await expect(ledger.getByRole('row').filter({ hasText: t.debt.kinds.SALE })).toContainText('+5.000đ')
  await ledger.getByRole('button', { name: t.common.close }).click()

  await row.getByRole('button', { name: t.debtPayments.collect(name) }).click()
  const dialog = page.getByRole('dialog', { name: t.debtPayments.title })
  await dialog.getByLabel(t.debtPayments.amount).fill('5000')
  const refreshed = page.waitForResponse((response) => response.url().includes('/api/v1/debtors'))
  await dialog.getByRole('button', { name: t.debtPayments.submit }).click()
  await refreshed
  // Khách đã hết nợ nhưng phiếu vừa lưu còn đó để in.
  await expect(dialog.getByRole('link', { name: t.debtPayments.print })).toBeVisible()
  await dialog.getByRole('button', { name: t.common.close }).first().click()
  await expect(row).toHaveCount(0)

  await page.getByRole('tab', { name: t.debt.allTab }).click()
  await page.getByRole('button', { name: t.debt.openLedger(name) }).click()
  const payment = ledger.getByRole('row').filter({ hasText: t.debt.kinds.PAYMENT })
  await expect(payment).toContainText('-5.000đ')
  await expect(payment).toContainText('0đ')
})

test('R14: Admin thấy hoá đơn và phiếu thu nào do API token tạo', async ({ page, playwright }) => {
  const token = 'Bot bán hàng E2E'
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  const menu = page.getByRole('navigation', { name: t.nav.label })
  await expect(menu).toBeVisible()

  const stores = await page.request.get('/api/v1/stores')
  const { items } = (await stores.json()) as { items: { id: string; code: string }[] }
  const created = await post(page, '/api-tokens', {
    name: token,
    storeId: items.find((store) => store.code === STORES.first.code)?.id,
    scopes: ['sales:write', 'debt:write'],
    expiresInDays: null,
  })
  expect(created.status()).toBe(201)
  const secret = ((await created.json()) as { token: string }).token
  const tokens = await page.request.get('/api/v1/api-tokens')
  const listed = (await tokens.json()) as { items: { name: string; createdAt: number }[] }
  const tokenCreatedAt = listed.items.find((item) => item.name === token)?.createdAt ?? 0
  const catalog = await page.request.get('/api/v1/pos/catalog')
  const stock = (await catalog.json()) as { items: { id: string; code: string }[] }
  const customers = await page.request.get(`/api/v1/customers?q=${DEBTOR.phone}`)
  const customerId = ((await customers.json()) as { items: { id: string }[] }).items[0]?.id

  // Context riêng, không có cookie của Admin.
  const bot = await playwright.request.newContext({
    baseURL: new URL(page.url()).origin,
    extraHTTPHeaders: { authorization: `Bearer ${secret}` },
  })
  const sold = await bot.post('/api/v1/invoices', {
    data: {
      id: newUuid(),
      customerId,
      items: [
        {
          productId: stock.items.find((item) => item.code === RULER.code)?.id,
          quantity: 1000,
          unitPrice: RULER.salePrice,
          discount: 0,
        },
      ],
      discount: 0,
      paidCash: 0,
      paidTransfer: 0,
    },
  })
  expect(sold.status()).toBe(201)
  const { invoiceNo } = (await sold.json()) as { invoiceNo: string }
  const collected = await bot.post('/api/v1/debt-payments', {
    data: { id: newUuid(), customerId, amount: 1000, method: 'CASH', note: '' },
  })
  expect(collected.status()).toBe(201)
  const { docNo } = (await collected.json()) as { docNo: string }
  await bot.dispose()

  await openHistory(page)
  await page.getByRole('button', { name: t.salesHistory.open(invoiceNo) }).click()
  const detail = page.getByRole('dialog', { name: t.salesHistory.detailTitle(invoiceNo) })
  const byToken = t.apiTokens.documentCreatedBy(token, formatVnDateTime(tokenCreatedAt))
  await expect(detail.getByText(byToken)).toBeVisible()
  await page.keyboard.press('Escape')

  await menu.getByRole('link', { name: t.nav.customers, exact: true }).click()
  await page.getByRole('button', { name: t.debt.openLedger(DEBTOR.name) }).click()
  const ledger = page.getByRole('dialog', { name: t.debt.ledgerTitle(DEBTOR.name) })
  await expect(ledger.getByRole('row').filter({ hasText: docNo })).toContainText(byToken)
})
