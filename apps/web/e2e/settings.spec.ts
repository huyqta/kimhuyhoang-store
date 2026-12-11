import { expect, test } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

test('Admin đổi giờ gửi báo cáo Telegram và giờ mới được giữ lại', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.settings, exact: true })
    .click()

  await page.getByLabel(t.settings.dailyReportHour).selectOption({ label: t.settings.hourOption(20) })
  await page.getByRole('button', { name: t.settings.saveReportHour, exact: true }).click()
  await expect(page.getByText(t.common.savedToast)).toBeVisible()

  await page.reload()
  await expect(page.getByLabel(t.settings.dailyReportHour)).toHaveValue('20')
})
