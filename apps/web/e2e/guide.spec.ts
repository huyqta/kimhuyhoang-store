import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const settingsLink = (page: Page) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name: t.nav.settings, exact: true })

test('Admin mở trang Hướng dẫn từ Cài đặt và xem từng phần', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await settingsLink(page).click()
  await page.getByRole('link', { name: t.guide.title, exact: true }).click()

  await expect(page.getByRole('heading', { name: t.guide.title, level: 1 })).toBeVisible()

  // Mỗi tab hiện đúng các mục của nó.
  for (const section of t.guide.sections) {
    await page.getByRole('tab', { name: section.title, exact: true }).click()
    for (const topic of section.topics) {
      await expect(page.getByRole('heading', { name: topic.title, exact: true })).toBeVisible()
    }
  }
})

test('R12: nhân viên không thấy Cài đặt và không mở được trang Hướng dẫn', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)
  await expect(page.getByRole('navigation', { name: t.nav.label })).toBeVisible()
  await expect(settingsLink(page)).toHaveCount(0)

  await page.goto('/settings/guide/')
  await expect(page.getByText(t.pages.forbidden)).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(0)
})
