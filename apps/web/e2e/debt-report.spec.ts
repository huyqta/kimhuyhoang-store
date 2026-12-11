import { expect, test } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

// Số liệu đã được kiểm ở test service; ở đây chỉ kiểm màn hình gọi đúng API và hiện đủ phần.
test('Admin xem báo cáo công nợ toàn chuỗi và theo cửa hàng', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/reports/')

  await page.getByRole('tab', { name: t.debtReport.tab }).click()

  // Báo cáo công nợ chỉ lọc theo cửa hàng.
  await expect(page.getByLabel(t.stockReport.warehouse, { exact: true })).toHaveCount(0)
  for (const label of [
    t.debtReport.total,
    t.debtReport.uninvoiced,
    t.debtReport.newDebt,
    t.debtReport.collected,
  ]) {
    await expect(page.getByRole('region', { name: label, exact: true })).toContainText('đ')
  }

  const loaded = page.waitForResponse((response) => response.url().includes('/debt-report?storeId='))
  await page.getByLabel(t.stockReport.store, { exact: true }).selectOption({ label: STORES.second.name })
  expect((await loaded).status()).toBe(200)
  await expect(page.getByRole('region', { name: t.debtReport.uninvoiced, exact: true })).toHaveCount(0)
})

test('R12: nhân viên không có tab báo cáo công nợ', async ({ page }) => {
  await logIn(page, ACCOUNTS.twoStores.username)
  await pickStore(page, STORES.second.name)
  await page.goto('/reports/')

  await expect(page.getByRole('tab', { name: t.stockReport.stockTab })).toBeVisible()
  await expect(page.getByRole('tab', { name: t.debtReport.tab })).toHaveCount(0)
})
