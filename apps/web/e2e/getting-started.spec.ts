import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const text = t.gettingStarted
const { steps } = text

const menuLink = (page: Page) =>
  page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name: t.nav.gettingStarted })
const step = (page: Page, name: string) => page.getByRole('heading', { level: 3, name, exact: true })
const invite = (page: Page) => page.getByRole('complementary', { name: text.invite.title })

test('Admin mở hướng dẫn từ menu, thấy cả bước thiết lập và đi được tới màn hình', async ({ page }) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await menuLink(page).click()

  await expect(page.getByRole('heading', { level: 1, name: text.title })).toBeVisible()
  await expect(step(page, steps.stores.title)).toBeVisible()
  await expect(step(page, steps.stock.title)).toHaveCount(0)
  await expect(page.getByRole('link', { name: text.howItWorks })).toBeVisible()

  await page.getByRole('link', { name: text.open(t.nav.stores) }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.stores })).toBeVisible()
})

test('R12: nhân viên chỉ thấy bước của mình, mọi liên kết đều mở được', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)
  await menuLink(page).click()

  await expect(step(page, steps.sale.title)).toBeVisible()
  await expect(step(page, steps.stock.title)).toBeVisible()
  await expect(step(page, steps.stores.title)).toHaveCount(0)
  await expect(page.getByRole('link', { name: text.howItWorks })).toHaveCount(0)
  // Thẻ kho chỉ quản trị mở được.
  await expect(page.getByRole('main')).not.toContainText(t.stockCard.title.toLowerCase())

  const links = page.getByRole('main').getByRole('list').getByRole('link')
  const hrefs = await links.evaluateAll((items) => items.map((item) => item.getAttribute('href') ?? ''))
  expect(hrefs.length).toBeGreaterThan(0)
  for (const href of new Set(hrefs)) {
    await page.goto(href)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(t.pages.forbidden)).toHaveCount(0)
  }
})

test('Tổng quan mời người mới xem hướng dẫn; ẩn rồi thì không hiện lại', async ({ page }) => {
  await logIn(page, ACCOUNTS.oneStore.username)
  await invite(page).getByRole('link', { name: text.invite.open }).click()
  await expect(page.getByRole('heading', { level: 1, name: text.title })).toBeVisible()

  await page.goto('/')
  await invite(page).getByRole('button', { name: text.invite.dismiss }).click()
  await expect(invite(page)).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.dashboard })).toBeVisible()
  await expect(invite(page)).toHaveCount(0)
})
