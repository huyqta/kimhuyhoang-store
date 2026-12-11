import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const NAME = 'Bot báo tồn'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const row = (page: Page) =>
  page.getByRole('table', { name: t.apiTokens.title }).getByRole('row').filter({ hasText: NAME })

async function openApiTokens(page: Page) {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.settings })
    .click()
  await page.getByRole('main').getByRole('link', { name: t.apiTokens.title }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.apiTokens.title })).toBeVisible()
}

test('R14: Admin tạo token, bot gọi được; thu hồi thì bị từ chối ngay', async ({ page, playwright }) => {
  await openApiTokens(page)
  await button(page, t.apiTokens.add).click()
  await dialog(page).getByLabel(t.apiTokens.name).fill(NAME)
  await dialog(page).getByLabel(t.users.columns.stores).selectOption({ label: STORES.first.name })
  await dialog(page).getByLabel(t.apiTokens.scopeLabels['stock:read']).check()
  await button(page, t.common.save).click()

  const token = await dialog(page).getByLabel(t.apiTokens.token).inputValue()
  await button(page, t.apiTokens.close).click()
  await expect(row(page)).toContainText(t.apiTokens.neverUsed)
  await expect(page.getByText(token)).toHaveCount(0)

  // Context riêng, không có cookie của Admin.
  const bot = await playwright.request.newContext({
    baseURL: new URL(page.url()).origin,
    extraHTTPHeaders: { authorization: `Bearer ${token}` },
  })
  expect((await bot.get('/api/v1/stock-report')).status()).toBe(200)
  expect((await bot.get('/api/v1/invoices')).status()).toBe(403)

  await page.reload()
  await expect(row(page)).not.toContainText(t.apiTokens.neverUsed)
  await button(page, t.apiTokens.revoke(NAME)).click()
  await button(page, t.apiTokens.revokeAction).click()
  await expect(row(page)).toContainText(t.apiTokens.status.REVOKED)
  expect((await bot.get('/api/v1/stock-report')).status()).toBe(401)
  await bot.dispose()
})
