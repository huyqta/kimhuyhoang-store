import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const NAME = 'Khách nhắc nợ E2E'
const NO_PHONE = 'Khách không số E2E'
const PHONE = '0988777666'

const row = (page: Page, name: string) =>
  page.getByRole('table', { name: t.debt.debtors }).getByRole('row').filter({ hasText: name })

async function addCustomer(page: Page, name: string, phone: string) {
  await page.getByRole('button', { name: t.customers.add, exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(t.customers.name).fill(name)
  await dialog.getByLabel(t.customers.phone).fill(phone)
  await dialog.getByRole('button', { name: t.common.save }).click()
  await expect(dialog).toHaveCount(0)
}

async function adjust(page: Page, name: string, direction: 'INCREASE' | 'DECREASE', amount: string) {
  await page
    .getByRole('table', { name: t.customers.list })
    .getByRole('row')
    .filter({ hasText: name })
    .getByRole('button', { name: t.debtAdjustments.adjust(name) })
    .click()
  const dialog = page.getByRole('dialog', { name: t.debtAdjustments.title })
  await dialog.getByRole('radio', { name: t.debtAdjustments.directions[direction] }).check()
  await dialog.getByLabel(t.debtAdjustments.amount).fill(amount)
  await dialog.getByLabel(t.debtAdjustments.reason).fill('Nhắc nợ E2E')
  await dialog.getByRole('button', { name: t.debtAdjustments.submit }).click()
  await expect(dialog).toHaveCount(0)
}

test('F8, R11: soạn tin nhắc nợ đúng dư nợ, sao chép và mở khung chat Zalo', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Không gọi ra Zalo thật.
  await context.route('https://zalo.me/**', (route) => route.fulfill({ body: 'Zalo' }))
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.first.name)
  await page
    .getByRole('navigation', { name: t.nav.label })
    .getByRole('link', { name: t.nav.customers, exact: true })
    .click()

  await addCustomer(page, NAME, PHONE)
  await addCustomer(page, NO_PHONE, '')
  await adjust(page, NAME, 'INCREASE', '125000')
  await adjust(page, NO_PHONE, 'INCREASE', '5000')
  await page.getByRole('tab', { name: t.debt.owingTab }).click()

  await expect(row(page, NO_PHONE)).toContainText(t.debtReminder.noPhone)
  await expect(
    row(page, NO_PHONE).getByRole('button', { name: t.debtReminder.remind(NO_PHONE) }),
  ).toBeDisabled()

  await row(page, NAME)
    .getByRole('button', { name: t.debtReminder.remind(NAME) })
    .click()
  const dialog = page.getByRole('dialog', { name: t.debtReminder.title })
  const message = dialog.getByLabel(t.debtReminder.message)
  await expect(message).toHaveValue(new RegExp(`${NAME}, ${STORES.first.name} .*125\\.000đ`))
  await message.fill('Tin đã sửa')

  const opened = context.waitForEvent('page')
  await dialog.getByRole('link', { name: t.debtReminder.send }).click()
  const chat = await opened
  await expect(chat).toHaveURL(`https://zalo.me/${PHONE}`)
  await chat.close()
  await expect(page.getByText(t.debtReminder.copied)).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Tin đã sửa')

  // Các spec dùng chung D1: trả dư nợ về 0.
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: t.debt.allTab }).click()
  await adjust(page, NAME, 'DECREASE', '125000')
  await adjust(page, NO_PHONE, 'DECREASE', '5000')
})
