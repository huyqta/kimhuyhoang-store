import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore, submitLogin } from './session'

const USERNAME = 'nhanvien.moi'
const FIRST_PASSWORD = 'mat-khau-ban-dau'
const RESET_PASSWORD = 'mat-khau-dat-lai'
const OWN_PASSWORD = 'mat-khau-tu-doi'

const LOGIN_URL = /\/login\/$/
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const row = (page: Page) =>
  page.getByRole('list', { name: t.users.title }).getByRole('listitem').filter({ hasText: USERNAME })

async function openUsers(page: Page) {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.settings })
    .click()
  await page.getByRole('main').getByRole('link', { name: t.users.title }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.users.title })).toBeVisible()
}

async function createStaff(page: Page) {
  await button(page, t.users.add).click()
  await dialog(page).getByLabel(t.auth.username).fill(USERNAME)
  await dialog(page).getByLabel(t.auth.password).fill(FIRST_PASSWORD)
  await dialog(page).getByLabel(t.users.fullName).fill('Nhân viên mới')
  await dialog(page).getByLabel(STORES.second.name).check()
  await button(page, t.common.save).click()
}

async function changeOwnPassword(page: Page, current: string) {
  await page.getByLabel(t.account.currentPassword).fill(current)
  await page.getByLabel(t.account.newPassword, { exact: true }).fill(OWN_PASSWORD)
  await page.getByLabel(t.account.confirmPassword).fill(OWN_PASSWORD)
  await button(page, t.account.changePassword).click()
}

test('Admin tạo nhân viên một cửa hàng; người đó chỉ thấy cửa hàng ấy và tự đổi mật khẩu', async ({
  page,
  browser,
}) => {
  await openUsers(page)
  await createStaff(page)
  await expect(row(page)).toContainText(STORES.second.name)
  await expect(row(page)).not.toContainText(STORES.first.name)

  const staff = await browser.newPage()
  await staff.goto('/login/')
  await submitLogin(staff, USERNAME, FIRST_PASSWORD)
  await expect(staff.getByRole('banner')).toContainText(STORES.second.name)
  await expect(staff.getByRole('banner')).not.toContainText(STORES.first.name)
  await expect(staff.getByLabel(t.stores.current)).toHaveCount(0)

  // Đặt lại mật khẩu đẩy phiên đang mở ra ngoài.
  await button(page, t.users.reset(USERNAME)).click()
  await dialog(page).getByLabel(t.users.newPassword).fill(RESET_PASSWORD)
  await button(page, t.common.save).click()
  await expect(dialog(page)).toHaveCount(0)
  await staff.reload()
  await expect(staff).toHaveURL(LOGIN_URL)

  await submitLogin(staff, USERNAME, RESET_PASSWORD)
  await staff.getByRole('link', { name: t.account.title }).click()
  // Sai mật khẩu hiện tại: báo lỗi tại chỗ, không bị đăng xuất.
  await changeOwnPassword(staff, 'khong-dung')
  await expect(staff.getByRole('main').getByRole('alert')).toBeVisible()
  await changeOwnPassword(staff, RESET_PASSWORD)
  await expect(staff).toHaveURL(LOGIN_URL)
  await submitLogin(staff, USERNAME, OWN_PASSWORD)
  await expect(staff.getByRole('banner')).toContainText(STORES.second.name)

  // Gán thêm cửa hàng, khoá rồi mở khoá.
  await button(page, t.users.edit(USERNAME)).click()
  await dialog(page).getByLabel(STORES.first.name).check()
  await button(page, t.common.save).click()
  await expect(row(page)).toContainText(STORES.first.name)

  await button(page, t.users.lock(USERNAME)).click()
  await button(page, t.users.lockAction).click()
  await expect(row(page)).toContainText(t.users.locked)
  await staff.reload()
  await expect(staff).toHaveURL(LOGIN_URL)

  await button(page, t.users.unlock(USERNAME)).click()
  await button(page, t.users.unlockAction).click()
  await expect(row(page)).not.toContainText(t.users.locked)
  await staff.close()
})
