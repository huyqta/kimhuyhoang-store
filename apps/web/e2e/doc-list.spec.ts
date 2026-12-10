import { vnMonthRange } from '@kimhuyhoang/shared'
import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

// Lịch sử phiếu giả trả qua route: kiểm tra giao diện gửi đúng tham số, không cần tạo hàng trăm phiếu.
const TOTAL = 120

async function openHistory(page: Page, search = '') {
  const requests: URLSearchParams[] = []
  await page.route('**/api/v1/inventory-docs?*', (route) => {
    const query = new URL(route.request().url()).searchParams
    requests.push(query)
    const pageNo = Number(query.get('page'))
    const pageSize = Number(query.get('pageSize'))
    const first = (pageNo - 1) * pageSize
    const items = Array.from({ length: Math.max(0, Math.min(pageSize, TOTAL - first)) }, (_, index) => {
      const number = String(first + index + 1).padStart(3, '0')
      return {
        id: `doc-${number}`,
        docNo: `PN-E2E-${number}`,
        type: 'IMPORT',
        status: 'DONE',
        reason: 'PURCHASE',
        warehouseId: 'kho',
        toWarehouseId: null,
        createdAt: Date.UTC(2026, 0, 1),
        itemCount: 1,
      }
    })
    return route.fulfill({ json: { items, total: TOTAL, page: pageNo, pageSize } })
  })
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page.goto(`/inventory-docs/history/${search}`)
  await expect(page.getByRole('table', { name: t.stockHistory.title })).toBeVisible()
  /** Tham số của lần gọi API gần nhất. */
  return () => Object.fromEntries(requests.at(-1) ?? [])
}

const pager = (page: Page) => page.getByRole('navigation', { name: t.table.pagination })
const summary = (page: Page, from: number, to: number) =>
  page.getByText(t.table.range(String(from), String(to), String(TOTAL)))

test('danh sách phiếu: đổi trang giữ trên URL, đổi cỡ trang về trang 1', async ({ page }) => {
  const lastRequest = await openHistory(page)

  await expect(summary(page, 1, 50)).toBeVisible()
  await pager(page).getByRole('button', { name: t.table.lastPage }).click()
  await expect(page).toHaveURL(/[?&]page=3/)
  await expect(summary(page, 101, 120)).toBeVisible()

  await page.reload()
  await expect(summary(page, 101, 120)).toBeVisible()

  await page.getByLabel(t.table.pageSize).selectOption('20')
  await expect(summary(page, 1, 20)).toBeVisible()
  await expect(page).not.toHaveURL(/page=/)
  expect(lastRequest()).toMatchObject({ page: '1', pageSize: '20' })
})

test('danh sách phiếu: tăng cỡ trang khi đang ở trang sau vẫn về trang 1', async ({ page }) => {
  await openHistory(page)
  await page.getByLabel(t.table.pageSize).selectOption('20')
  await pager(page).getByRole('button', { name: t.table.lastPage }).click()
  await expect(summary(page, 101, 120)).toBeVisible()

  await page.getByLabel(t.table.pageSize).selectOption('100')

  await expect(summary(page, 1, 100)).toBeVisible()
  await expect(page).not.toHaveURL(/page=/)
})

test('danh sách phiếu: gõ ngày bằng bàn phím không làm mất đầu còn lại', async ({ page }) => {
  const lastRequest = await openHistory(page, '?from=2026-01-05&to=2026-01-20')
  const to = page.getByLabel(t.docTable.to)

  await to.focus()
  // Ngày trùng tháng nên đúng với mọi thứ tự ô của trình duyệt; năm gõ từng chữ số.
  await to.pressSequentially('03032026')

  await expect.poll(lastRequest).toMatchObject({ from: '2026-01-05', to: '2026-03-03' })
})

test('danh sách phiếu: ngày sai trên URL thì dùng tháng này', async ({ page }) => {
  const lastRequest = await openHistory(page, '?from=2026-02-30')

  expect(lastRequest()).toMatchObject(vnMonthRange(Date.now()))
})

test('danh sách phiếu: trang quá cuối trên URL tự lùi về trang cuối', async ({ page }) => {
  await openHistory(page, '?page=99')

  await expect(page).toHaveURL(/[?&]page=3/)
  await expect(summary(page, 101, 120)).toBeVisible()
})

test('danh sách phiếu: mặc định tháng này, lọc ngày, xem mọi thời gian', async ({ page }) => {
  const lastRequest = await openHistory(page)
  const month = vnMonthRange(Date.now())

  await expect(page.getByLabel(t.docTable.from)).toHaveValue(month.from)
  expect(lastRequest()).toMatchObject(month)

  await page.getByLabel(t.docTable.from).fill('2026-01-05')
  await expect(page).toHaveURL(/from=2026-01-05/)
  await expect.poll(lastRequest).toMatchObject({ from: '2026-01-05', to: month.to })

  await page.getByRole('button', { name: t.docTable.allTime }).click()
  await expect(page).toHaveURL(/range=all/)
  await expect.poll(() => Object.keys(lastRequest())).not.toContain('from')
})

test('danh sách phiếu: sắp theo số phiếu và ngày ở server', async ({ page }) => {
  const lastRequest = await openHistory(page)
  expect(lastRequest()).toMatchObject({ sort: 'createdAt', order: 'desc' })

  const byNumber = page.getByRole('button', { name: t.table.sortBy(t.docTable.docNo) })
  await byNumber.click()
  await expect.poll(lastRequest).toMatchObject({ sort: 'docNo' })
  const firstOrder = lastRequest().order
  await byNumber.click()
  await expect.poll(() => lastRequest().order).not.toBe(firstOrder)

  await page.getByRole('button', { name: t.table.sortBy(t.docTable.createdAt) }).click()
  await expect.poll(lastRequest).toMatchObject({ sort: 'createdAt' })
})
