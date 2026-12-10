import {
  CancelDocInput,
  CancelledDoc,
  CreateInvoiceInput,
  IdParams,
  Invoice,
  InvoiceList,
  InvoiceListQuery,
  InvoiceReceipt,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { cancelInvoice, createInvoice, getInvoiceReceipt, listInvoices } from '../../services/sales'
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

// F6: lịch sử bán hàng của cửa hàng đang làm việc; User chỉ thấy hoá đơn của mình (R12).
const listRoute = defineRoute({
  method: 'get',
  path: '/invoices',
  auth: 'user',
  request: { query: InvoiceListQuery },
  responses: {
    200: { content: { 'application/json': { schema: InvoiceList } }, description: 'Lịch sử bán hàng' },
    403: { description: 'Chưa chọn cửa hàng' },
  },
})

// R12: User chỉ in được hoá đơn của mình ở cửa hàng đang làm việc; Admin in được mọi hoá đơn.
const receiptRoute = defineRoute({
  method: 'get',
  path: '/invoices/{id}/receipt',
  auth: 'user',
  request: { params: IdParams },
  responses: {
    200: {
      content: { 'application/json': { schema: InvoiceReceipt } },
      description: 'Dữ liệu in hoá đơn',
    },
    403: { description: 'Nhân viên chưa chọn cửa hàng' },
    404: { description: 'Không tìm thấy hoá đơn' },
  },
})

// R5: chỉ Admin huỷ hoá đơn của cửa hàng đang làm việc (R12).
const cancelRoute = defineRoute({
  method: 'post',
  path: '/invoices/{id}/cancel',
  auth: 'admin',
  request: {
    params: IdParams,
    body: { content: { 'application/json': { schema: CancelDocInput } } },
  },
  responses: {
    200: { content: { 'application/json': { schema: CancelledDoc } }, description: 'Hoá đơn đã huỷ' },
    403: { description: 'Không phải Admin, hoặc chưa chọn cửa hàng' },
    404: { description: 'Không tìm thấy hoá đơn' },
    409: { description: 'Hoá đơn đã huỷ trước đó' },
  },
})

export function registerInvoiceRoutes(app: App): void {
  app.openapi(createRoute, async (c) => {
    const { invoice, replayed } = await createInvoice(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(invoice, replayed ? 200 : 201)
  })
  app.openapi(listRoute, async (c) =>
    c.json(await listInvoices(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(cancelRoute, async (c) =>
    c.json(await cancelInvoice(c.var.deps, c.var.actor, c.req.valid('param').id, c.req.valid('json')), 200),
  )
  app.openapi(receiptRoute, async (c) => {
    return c.json(await getInvoiceReceipt(c.var.deps, c.var.actor, c.req.valid('param').id), 200)
  })
}
