import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const NAME = 'Khách điều chỉnh nợ E2E'

const openCustomers = (page: Page) =>
  page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.customers, exact: true })
    .click()

const row = (page: Page) =>
  page.getByRole('table', { name: t.customers.list }).getByRole('row').filter({ hasText: NAME })

async function adjust(page: Page, direction: 'INCREASE' | 'DECREASE', amount: string, reason: string) {
  await row(page)
    .getByRole('button', { name: t.debtAdjustments.adjust(NAME) })
    .click()
  const dialog = page.getByRole('dialog', { name: t.debtAdjustments.title })
  await dialog.getByRole('radio', { name: t.debtAdjustments.directions[direction] }).check()
  await dialog.getByLabel(t.debtAdjustments.amount).fill(amount)
  await dialog.getByLabel(t.debtAdjustments.reason).fill(reason)
  await dialog.getByRole('button', { name: t.debtAdjustments.submit }).click()
  return dialog
}

test('F8: Admin tăng rồi xoá nợ có lý do; nhân viên không thấy nút điều chỉnh', async ({ page, browser }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await openCustomers(page)
  await page.getByRole('button', { name: t.customers.add, exact: true }).click()
  await page.getByRole('dialog').getByLabel(t.customers.name).fill(NAME)
  // Đặt hạn mức khác 0 để ô "0đ" trên dòng chỉ có thể là dư nợ.
  await page.getByRole('dialog').getByLabel(t.customers.debtLimitOrDefault).fill('1000000')
  await page.getByRole('dialog').getByRole('button', { name: t.common.save }).click()

  const increased = await adjust(page, 'INCREASE', '70000', 'Nợ sổ cũ')
  await expect(increased).toHaveCount(0)
  await expect(row(page)).toContainText('70.000đ')

  // Giảm quá dư nợ: báo lỗi và giữ hộp thoại.
  const rejected = await adjust(page, 'DECREASE', '70001', 'Xoá nợ')
  await expect(rejected.getByRole('alert')).toBeVisible()
  await rejected.getByLabel(t.debtAdjustments.amount).fill('70000')
  await rejected.getByRole('button', { name: t.debtAdjustments.submit }).click()
  await expect(rejected).toHaveCount(0)
  await expect(row(page).getByRole('cell', { name: '0đ', exact: true })).toHaveCount(1)

  await page.getByRole('button', { name: t.debt.openLedger(NAME) }).click()
  const ledger = page.getByRole('dialog', { name: t.debt.ledgerTitle(NAME) })
  await expect(ledger.getByRole('row').filter({ hasText: 'Xoá nợ' })).toContainText('-70.000đ')
  await expect(ledger.getByRole('row').filter({ hasText: 'Nợ sổ cũ' })).toContainText('+70.000đ')

  const staffPage = await browser.newPage()
  await logIn(staffPage, ACCOUNTS.oneStore.username)
  await openCustomers(staffPage)
  await expect(row(staffPage)).toBeVisible()
  await expect(staffPage.getByRole('button', { name: t.debtAdjustments.adjust(NAME) })).toHaveCount(0)
  await staffPage.close()
})
