import {
  CreateDebtPaymentInput,
  CustomerOpenDebt,
  DebtPayment,
  DebtPaymentReceipt,
  IdParams,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createDebtPayment, getCustomerOpenDebt, getDebtPaymentReceipt } from '../../services/debt-payments'
import { defineRoute } from '../define-route'

const saved = { content: { 'application/json': { schema: DebtPayment } }, description: 'Phiếu thu nợ' }

// F8: cửa hàng thu lấy từ phiên (R12). Gửi lại cùng `id` trả 200 (R13).
const createRoute = defineRoute({
  method: 'post',
  path: '/debt-payments',
  auth: 'user',
  scopes: ['debt:write'],
  request: { body: { content: { 'application/json': { schema: CreateDebtPaymentInput } } } },
  responses: {
    200: { ...saved, description: 'Phiếu đã được lưu từ lần gửi trước' },
    201: saved,
    403: { description: 'Chưa chọn cửa hàng' },
    404: { description: 'Không tìm thấy khách' },
    409: { description: 'Thu vượt dư nợ hoặc vượt hoá đơn đã chọn' },
  },
})

// Khách và công nợ dùng chung toàn chuỗi nên không lọc theo cửa hàng (R11).
const openDebtRoute = defineRoute({
  method: 'get',
  path: '/customers/{id}/open-invoices',
  auth: 'user',
  scopes: ['debt:read'],
  request: { params: IdParams },
  responses: {
    200: {
      content: { 'application/json': { schema: CustomerOpenDebt } },
      description: 'Dư nợ và hoá đơn còn nợ',
    },
    404: { description: 'Không tìm thấy khách' },
  },
})

// R12: User chỉ in được phiếu của mình ở cửa hàng đang làm việc; Admin in được mọi phiếu.
const receiptRoute = defineRoute({
  method: 'get',
  path: '/debt-payments/{id}/receipt',
  auth: 'user',
  request: { params: IdParams },
  responses: {
    200: {
      content: { 'application/json': { schema: DebtPaymentReceipt } },
      description: 'Dữ liệu in phiếu thu',
    },
    403: { description: 'Nhân viên chưa chọn cửa hàng' },
    404: { description: 'Không tìm thấy phiếu thu' },
  },
})

export function registerDebtPaymentRoutes(app: App): void {
  app.openapi(createRoute, async (c) => {
    const { payment, replayed } = await createDebtPayment(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(payment, replayed ? 200 : 201)
  })
  app.openapi(openDebtRoute, async (c) =>
    c.json(await getCustomerOpenDebt(c.var.deps, c.req.valid('param').id), 200),
  )
  app.openapi(receiptRoute, async (c) =>
    c.json(await getDebtPaymentReceipt(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
}
