import { CreateDebtAdjustmentInput, DebtAdjustment } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createDebtAdjustment } from '../../services/debt-adjustments'
import { defineRoute } from '../define-route'

const saved = {
  content: { 'application/json': { schema: DebtAdjustment } },
  description: 'Phiếu điều chỉnh công nợ',
}

// F8: chỉ Admin; cửa hàng lấy từ phiên (R12). Gửi lại cùng `id` trả 200 (R13).
const createRoute = defineRoute({
  method: 'post',
  path: '/debt-adjustments',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateDebtAdjustmentInput } } } },
  responses: {
    200: { ...saved, description: 'Phiếu đã được lưu từ lần gửi trước' },
    201: saved,
    404: { description: 'Không tìm thấy khách' },
    409: { description: 'Giảm vượt dư nợ' },
  },
})

export function registerDebtAdjustmentRoutes(app: App): void {
  app.openapi(createRoute, async (c) => {
    const { adjustment, replayed } = await createDebtAdjustment(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(adjustment, replayed ? 200 : 201)
  })
}
