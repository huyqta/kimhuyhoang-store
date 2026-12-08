import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const STORE = 'Chi nhánh E2E'
const MAIN = 'Kho chi nhánh'
const SPARE = 'Kho phụ E2E'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog')
const warehouse = (page: Page, name: string) =>
  page
    .getByRole('list', { name: t.warehouses.of(STORE) })
    .getByRole('listitem')
    .filter({ hasText: name })

async function openStores(page: Page) {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name: t.nav.stores }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.nav.stores })).toBeVisible()
}

async function createStore(page: Page) {
  await button(page, t.stores.add).click()
  await dialog(page).getByLabel(t.stores.code).fill('e2ecn')
  await dialog(page).getByLabel(t.stores.name).fill(STORE)
  await dialog(page).getByLabel(t.stores.defaultWarehouseName).fill(MAIN)
  await button(page, t.common.save).click()
}

test('Admin tạo cửa hàng kèm kho mặc định, thêm kho và đổi mặc định, rồi ngừng cửa hàng', async ({
  page,
}) => {
  await openStores(page)
  await createStore(page)
  await expect(page.getByRole('region', { name: STORE })).toContainText('E2ECN')
  await expect(warehouse(page, MAIN)).toContainText(t.warehouses.isDefault)

  await page.getByRole('region', { name: STORE }).getByRole('button', { name: t.warehouses.add }).click()
  await dialog(page).getByLabel(t.warehouses.name).fill(SPARE)
  await dialog(page).getByLabel(t.warehouses.allowNegative).check()
  await button(page, t.common.save).click()
  await expect(warehouse(page, SPARE)).toContainText(t.warehouses.negativeAllowed)

  await button(page, t.warehouses.setDefault(SPARE)).click()
  await button(page, t.warehouses.setDefaultAction).click()
  await expect(warehouse(page, SPARE)).toContainText(t.warehouses.isDefault)
  await expect(warehouse(page, MAIN)).not.toContainText(t.warehouses.isDefault)

  // Ngừng ở cuối để không để lại thêm cửa hàng hoạt động cho các spec khác.
  await button(page, t.stores.deactivate(STORE)).click()
  await button(page, t.stores.deactivateAction).click()
  await expect(page.getByRole('region', { name: STORE })).toContainText(t.stores.inactive)
})
