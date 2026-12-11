import { expect, test } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

test('form trong hộp thoại tải lỗi thì báo tại chỗ, thử lại được mà không tải lại trang', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.customers, exact: true })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.customers })).toBeVisible()
  await page.waitForLoadState('networkidle')

  // Mất mạng đúng lúc cần tải phần form.
  const chunks = '**/_next/static/**/*.js'
  await page.route(chunks, (route) => route.abort())
  await page.getByRole('button', { name: t.customers.add, exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('alert')).toContainText(t.errors.network)
  await expect(dialog.getByText(t.errors.reloadHint)).toBeVisible()

  await page.unroute(chunks)
  await dialog.getByRole('button', { name: t.common.retry }).click()
  await expect(dialog.getByLabel(t.customers.name)).toBeVisible()
})
