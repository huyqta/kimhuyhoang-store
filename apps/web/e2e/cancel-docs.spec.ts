import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/i18n/vi'
import { ACCOUNTS, STORES } from './accounts'
import { logIn, pickStore } from './session'

const WAREHOUSE = 'Kho cửa hàng 2'
const origin = (page: Page) => ({ origin: new URL(page.url()).origin })

/** Tạo hàng riêng và nhập 5 cái bằng phiếu nhập hoàn thành qua API; trả id hàng và id phiếu. */
async function createImportedDoc(page: Page) {
  const created = await page.request.post('/api/v1/products', {
    headers: origin(page),
    data: {
      code: 'HUYPHIEUE2E',
      barcode: '',
      name: 'Hàng huỷ phiếu E2E',
      categoryId: null,
      unit: 'cái',
      salePrice: 5000,
      costPrice: 0,
      minStock: 0,
      note: '',
    },
  })
  expect(created.status()).toBe(201)
  const { id: productId } = (await created.json()) as { id: string }
  const warehouses = (await (await page.request.get('/api/v1/warehouses')).json()) as {
    items: { id: string; name: string }[]
  }
  const docId = crypto.randomUUID()
  const imported = await page.request.post('/api/v1/import-docs', {
    headers: origin(page),
    data: {
      id: docId,
      warehouseId: warehouses.items.find((w) => w.name === WAREHOUSE)?.id,
      reason: 'PURCHASE',
      supplierName: '',
      note: '',
      status: 'DONE',
      items: [{ productId, quantity: 5000, unitPrice: 1000 }],
    },
  })
  expect(imported.status()).toBe(201)
  return { productId, docId }
}

test('R5: Admin huỷ phiếu nhập: bắt buộc lý do, huỷ xong thấy Đã huỷ kèm lý do và hết nút huỷ', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.admin.username)
  await pickStore(page, STORES.second.name)
  const { productId, docId } = await createImportedDoc(page)

  await page.goto(`/inventory-docs/import/?id=${docId}`)
  await page.getByRole('button', { name: t.cancelDoc.title }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: t.cancelDoc.confirm })).toBeDisabled()
  await dialog.getByLabel(t.cancelDoc.reason).fill('Nhập nhầm')
  await dialog.getByRole('button', { name: t.cancelDoc.confirm }).click()

  await expect(page.getByText(t.importDocs.statuses.CANCELLED)).toBeVisible()
  await expect(page.getByRole('button', { name: t.cancelDoc.title })).toHaveCount(0)
  const info = page.getByRole('region', { name: t.cancelDoc.info })
  await expect(info).toContainText(`${t.cancelDoc.reason}: Nhập nhầm`)
  await expect(info).toContainText(`${t.cancelDoc.by}: ${ACCOUNTS.admin.fullName}`)
  await expect(info).toContainText(new RegExp(`${t.cancelDoc.at}: \\d`))

  // products.spec.ts chờ danh sách hàng đang kinh doanh trống khi xong, nên ngừng hàng của spec này.
  const retired = await page.request.post(`/api/v1/products/${productId}/deactivate`, {
    headers: origin(page),
  })
  expect(retired.status()).toBe(204)
})
