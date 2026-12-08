import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'

// Không viết cứng phiên bản: tăng version không được làm test đỏ.
const CONNECTED = new RegExp(t.apiStatus.connected('[\\w.-]+').replace(/[()]/g, '\\$&'))

async function recordCspViolations(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      document.documentElement.dataset.cspViolation = event.violatedDirective
    })
  })
}

test('trang đăng nhập hiển thị tên cửa hàng và gọi được API cùng tên miền', async ({ page }) => {
  await page.goto('/login/')

  await expect(page.getByRole('heading', { level: 1, name: t.appName })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(CONNECTED)
})

test('trang đăng nhập báo lỗi khi API không phản hồi được', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.fulfill({ status: 500 }))

  await page.goto('/login/')

  await expect(page.getByRole('main').getByRole('alert')).toHaveText(t.apiStatus.error)
})

test('CSP không chặn script của trang nhưng chặn script chèn thêm', async ({ page }) => {
  await recordCspViolations(page)
  await page.goto('/login/')
  await expect(page.getByRole('status')).toHaveText(CONNECTED)
  await expect(page.locator('html')).not.toHaveAttribute('data-csp-violation')

  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent = 'document.documentElement.dataset.injected = "1"'
    document.body.append(script)
  })

  await expect(page.locator('html')).toHaveAttribute('data-csp-violation', /script-src/)
  await expect(page.locator('html')).not.toHaveAttribute('data-injected')
})

test('trang HTML cấm proxy sửa nội dung, file JS thì không', async ({ page, request }) => {
  const response = await page.goto('/')
  // Không có no-transform, zone Cloudflare tự chèn script vào trang và CSP chặn chúng.
  expect(response?.headers()['cache-control']).toBe('public, max-age=0, must-revalidate, no-transform')

  const src = await page.locator('script[src^="/_next/"]').first().getAttribute('src')
  const script = await request.get(src ?? '')
  expect(script.headers()['cache-control']).not.toContain('no-transform')
})

test('đường dẫn lạ ngoài /api trả trang 404 tĩnh', async ({ page }) => {
  await recordCspViolations(page)
  const response = await page.goto('/khong-ton-tai', { waitUntil: 'networkidle' })

  expect(response?.status()).toBe(404)
  // CSP này đến từ _headers: response do lớp file tĩnh trả, không chạy code Worker.
  expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")
  await expect(page.getByRole('heading', { level: 1, name: t.notFound.title })).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-csp-violation')
  await page.getByRole('link', { name: t.notFound.backHome }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.appName })).toBeVisible()
})

test('HTML tĩnh của trang chủ có tiêu đề mà smoke test sau deploy tìm', async ({ request }) => {
  // deploy.yml tải "/" bằng curl (không chạy JavaScript) rồi tìm thẻ h1.
  const response = await request.get('/')

  expect(await response.text()).toContain('<h1')
})

test('API cùng tên miền trả lỗi 404 dạng JSON', async ({ request }) => {
  const response = await request.get('/api/v1/khong-ton-tai')

  expect(response.status()).toBe(404)
  expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
})
