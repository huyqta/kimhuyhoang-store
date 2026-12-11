// Thao tác đăng nhập dùng chung cho các spec.
import type { Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { E2E_PASSWORD } from './accounts'

export async function submitLogin(page: Page, username: string, password = E2E_PASSWORD) {
  // Mọi spec chạy từ một máy: mỗi lần đăng nhập một "địa chỉ" riêng để không chạm giới hạn request.
  await page.setExtraHTTPHeaders({ 'cf-connecting-ip': crypto.randomUUID() })
  await page.getByLabel(t.auth.username).fill(username)
  await page.getByLabel(t.auth.password).fill(password)
  await page.getByRole('button', { name: t.auth.submit }).click()
}

export async function logIn(page: Page, username: string) {
  await page.goto('/login/')
  await submitLogin(page, username)
}

export const pickStore = (page: Page, name: string) => page.getByRole('button', { name }).click()
