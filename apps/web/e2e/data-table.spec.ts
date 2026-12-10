import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const table = (page: Page) => page.getByRole('table', { name: t.users.title })
// Ô đầu của mỗi dòng dữ liệu (dòng tiêu đề không có `cell`).
const accountNames = async (page: Page) => {
  const rows = await table(page).getByRole('row').all()
  const cells = await Promise.all(rows.map((row) => row.getByRole('cell').first().allTextContents()))
  return cells.flat()
}

async function openUsers(page: Page) {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page.goto('/settings/users/')
  await expect(table(page)).toBeVisible()
}

test('bảng dữ liệu: ẩn/hiện cột bằng menu Cột, sắp xếp hai chiều theo tiêu đề', async ({ page }) => {
  await openUsers(page)

  const roleHeader = table(page).getByRole('columnheader', { name: t.users.columns.role })
  await expect(roleHeader).toHaveCount(1)
  await page.getByRole('button', { name: t.table.columns }).click()
  await page.getByRole('menuitemcheckbox', { name: t.users.columns.role }).click()
  // Menu vẫn mở sau khi bỏ chọn để chỉnh nhiều cột liền.
  await expect(page.getByRole('menuitemcheckbox', { name: t.users.columns.role })).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(roleHeader).toHaveCount(0)

  const sort = table(page).getByRole('button', { name: t.table.sortBy(t.users.columns.account) })
  await sort.click()
  const accountHeader = table(page).getByRole('columnheader', { name: t.users.columns.account })
  await expect(accountHeader).toHaveAttribute('aria-sort', 'ascending')
  const ascending = await accountNames(page)
  // Tên tài khoản seed: "Nhân viên chưa gán" đứng đầu, "Quản trị" đứng cuối.
  expect(ascending[0]).toContain(ACCOUNTS.noStore.fullName)
  expect(ascending.at(-1)).toContain(ACCOUNTS.admin.fullName)
  await sort.click()
  await expect(accountHeader).toHaveAttribute('aria-sort', 'descending')
  expect(await accountNames(page)).toEqual([...ascending].reverse())
})

test('bảng dữ liệu trên điện thoại hiện thành thẻ, không tràn ngang', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await openUsers(page)
  await expect(table(page).getByRole('row').filter({ hasText: ACCOUNTS.oneStore.fullName })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
