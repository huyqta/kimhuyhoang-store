import { expect, test } from '@playwright/test'
import { t } from '../src/i18n/vi'

test('trang chủ hiển thị tên cửa hàng', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1, name: t.appName })).toBeVisible()
})

test('API cùng tên miền trả lỗi 404 dạng JSON', async ({ request }) => {
  const response = await request.get('/api/v1/khong-ton-tai')

  expect(response.status()).toBe(404)
  expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
})
