import { expect, test } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

// Số liệu đã được kiểm ở test service; ở đây chỉ kiểm màn hình gọi đúng API và hiện đủ phần.
test('Admin xem báo cáo bán hàng theo ngày, tháng, cửa hàng', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/reports/')

  await page.getByRole('tab', { name: t.salesReport.tab }).click()

  // Báo cáo bán hàng chỉ lọc theo cửa hàng.
  await expect(page.getByLabel(t.stockReport.store, { exact: true })).toBeVisible()
  await expect(page.getByLabel(t.stockReport.warehouse, { exact: true })).toHaveCount(0)
  await expect(page.getByLabel(t.stockReport.category, { exact: true })).toHaveCount(0)
  for (const label of [t.salesReport.revenue, t.salesReport.cost, t.salesReport.grossProfit]) {
    await expect(page.getByRole('region', { name: label, exact: true })).toContainText('đ')
  }
  for (const group of ['month', 'store'] as const) {
    const loaded = page.waitForResponse((response) => response.url().includes(`groupBy=${group}`))
    await page.getByLabel(t.salesReport.groupBy).selectOption(group)
    expect((await loaded).status()).toBe(200)
  }

  await page.getByRole('tab', { name: t.stockReport.stockTab }).click()
  await expect(page.getByLabel(t.stockReport.warehouse, { exact: true })).toBeVisible()
})

test('R12: nhân viên không có tab báo cáo bán hàng', async ({ page }) => {
  await logIn(page, ACCOUNTS.twoStores.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/reports/')

  await expect(page.getByRole('tab', { name: t.stockReport.stockTab })).toBeVisible()
  await expect(page.getByRole('tab', { name: t.salesReport.tab })).toHaveCount(0)
})
