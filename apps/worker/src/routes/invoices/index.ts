import { CreateInvoiceInput, Invoice } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createInvoice } from '../../services/sales'
import { defineRoute } from '../define-route'

const saved = { content: { 'application/json': { schema: Invoice } }, description: 'Hoá đơn' }

// F5: nhân viên nhập đơn đã bán; cửa hàng lấy từ phiên (R12). Gửi lại cùng `id` trả 200 (R13).
const createRoute = defineRoute({
  method: 'post',
  path: '/invoices',
  auth: 'user',
  request: { body: { content: { 'application/json': { schema: CreateInvoiceInput } } } },
  responses: {
    200: { ...saved, description: 'Hoá đơn đã được lưu từ lần gửi trước' },
    201: saved,
    404: { description: 'Không tìm thấy hàng hoặc khách' },
    409: { description: 'Không đủ tồn (R3), vượt hạn mức nợ, hoặc khách không được ghi nợ' },
  },
})

export function registerInvoiceRoutes(app: App): void {
  app.openapi(createRoute, async (c) => {
    const { invoice, replayed } = await createInvoice(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(invoice, replayed ? 200 : 201)
  })
}
