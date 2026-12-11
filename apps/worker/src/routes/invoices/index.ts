import {
  CancelDocInput,
  CancelledDoc,
  CreateInvoiceInput,
  CreateSaleReturnInput,
  IdParams,
  Invoice,
  InvoiceList,
  InvoiceListQuery,
  InvoiceReceipt,
  ReturnableInvoice,
  SaleReturn,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import {
  cancelInvoice,
  cancelSaleReturn,
  createInvoice,
  createSaleReturn,
  getInvoiceReceipt,
  getReturnableInvoice,
  listInvoices,
} from '../../services/sales'
import { defineRoute } from '../define-route'

const saved = { content: { 'application/json': { schema: Invoice } }, description: 'Hoá đơn' }

// F5: nhân viên nhập đơn đã bán; cửa hàng lấy từ phiên (R12). Gửi lại cùng `id` trả 200 (R13).
const createRoute = defineRoute({
  method: 'post',
  path: '/invoices',
  auth: 'user',
  scopes: ['sales:write'],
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
  scopes: ['sales:read'],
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
  scopes: ['sales:read'],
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
    409: { description: 'Hoá đơn đã huỷ, đã được thu nợ, đã điều chỉnh giảm nợ hoặc đã có phiếu trả' },
  },
})

// F5: R12: nhân viên chỉ trả hàng cho hoá đơn của mình ở cửa hàng đang làm việc.
const returnableRoute = defineRoute({
  method: 'get',
  path: '/invoices/{id}/returnable',
  auth: 'user',
  request: { params: IdParams },
  responses: {
    200: {
      content: { 'application/json': { schema: ReturnableInvoice } },
      description: 'Số còn trả được và các phiếu trả đã lập',
    },
    403: { description: 'Chưa chọn cửa hàng' },
    404: { description: 'Không tìm thấy hoá đơn' },
  },
})

const savedReturn = { content: { 'application/json': { schema: SaleReturn } }, description: 'Phiếu trả' }

// F5: trả hàng. Gửi lại cùng `id` trả 200 (R13).
const returnRoute = defineRoute({
  method: 'post',
  path: '/invoices/{id}/returns',
  auth: 'user',
  request: {
    params: IdParams,
    body: { content: { 'application/json': { schema: CreateSaleReturnInput } } },
  },
  responses: {
    200: { ...savedReturn, description: 'Phiếu trả đã được lưu từ lần gửi trước' },
    201: savedReturn,
    404: { description: 'Không tìm thấy hoá đơn' },
    409: { description: 'Trả quá số còn lại, hoá đơn đã huỷ hoặc vừa thay đổi' },
  },
})

// R5: chỉ Admin huỷ phiếu trả của cửa hàng đang làm việc (R12).
const cancelReturnRoute = defineRoute({
  method: 'post',
  path: '/sale-returns/{id}/cancel',
  auth: 'admin',
  request: {
    params: IdParams,
    body: { content: { 'application/json': { schema: CancelDocInput } } },
  },
  responses: {
    200: { content: { 'application/json': { schema: CancelledDoc } }, description: 'Phiếu trả đã huỷ' },
    403: { description: 'Không phải Admin, hoặc chưa chọn cửa hàng' },
    404: { description: 'Không tìm thấy phiếu trả' },
    409: { description: 'Phiếu trả đã huỷ trước đó, hoặc hàng trả về không còn đủ tồn (R3)' },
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
  app.openapi(cancelReturnRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await cancelSaleReturn(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
  app.openapi(returnableRoute, async (c) =>
    c.json(await getReturnableInvoice(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
  app.openapi(returnRoute, async (c) => {
    const { id } = c.req.valid('param')
    const { saleReturn, replayed } = await createSaleReturn(c.var.deps, c.var.actor, id, c.req.valid('json'))
    return c.json(saleReturn, replayed ? 200 : 201)
  })
  app.openapi(receiptRoute, async (c) => {
    return c.json(await getInvoiceReceipt(c.var.deps, c.var.actor, c.req.valid('param').id), 200)
  })
}
