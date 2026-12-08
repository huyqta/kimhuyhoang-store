import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const list = (page: Page) => page.getByRole('list', { name: t.categories.title })
const row = (page: Page, name: string) => list(page).getByRole('listitem').filter({ hasText: name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function openCategories(page: Page) {
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.products })
    .click()
  await page.getByRole('main').getByRole('link', { name: t.categories.title }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.categories.title })).toBeVisible()
}

async function save(page: Page, name: string) {
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(t.categories.name).fill(name)
  await dialog.getByRole('button', { name: t.common.save }).click()
}

async function logInAsAdmin(page: Page) {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await openCategories(page)
}

test('Admin tạo nhóm cha, nhóm con, đổi tên và xoá; nhân viên chỉ xem', async ({ page, browser }) => {
  await logInAsAdmin(page)

  await button(page, t.categories.add).click()
  await save(page, 'Văn phòng phẩm')
  await button(page, t.categories.addChild('Văn phòng phẩm')).click()
  await save(page, 'Bút')
  await expect(row(page, 'Văn phòng phẩm')).toHaveAttribute('aria-level', '1')
  await expect(row(page, 'Bút')).toHaveAttribute('aria-level', '2')

  // Trùng tên trong cùng nhóm cha: báo lỗi và giữ hộp thoại.
  await button(page, t.categories.addChild('Văn phòng phẩm')).click()
  await save(page, 'bút')
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: t.common.close }).click()

  // Nhóm còn nhóm con thì không xoá được.
  await button(page, t.categories.remove('Văn phòng phẩm')).click()
  await page.getByRole('dialog').getByRole('button', { name: t.common.delete }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: t.common.cancel }).click()

  await button(page, t.categories.edit('Bút')).click()
  // Nhóm không được chọn chính nó làm cha.
  await expect(page.getByLabel(t.categories.parent).getByRole('option')).toHaveCount(2)
  await save(page, 'Bút bi')
  await expect(row(page, 'Bút bi')).toBeVisible()

  const staff = await browser.newPage()
  await logIn(staff, ACCOUNTS.oneStore.username)
  await openCategories(staff)
  await expect(row(staff, 'Bút bi')).toBeVisible()
  await expect(button(staff, t.categories.add)).toHaveCount(0)
  await expect(list(staff).getByRole('button')).toHaveCount(0)
  await staff.close()

  for (const name of ['Bút bi', 'Văn phòng phẩm']) {
    await button(page, t.categories.remove(name)).click()
    await page.getByRole('dialog').getByRole('button', { name: t.common.delete }).click()
    await expect(row(page, name)).toHaveCount(0)
  }
  await expect(page.getByText(t.categories.empty)).toBeVisible()
})
