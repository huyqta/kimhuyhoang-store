import { CancelDocInput, CancelledDoc, IdParams } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { cancelInventoryDoc } from '../../services/inventory-docs'
import { defineRoute } from '../define-route'

// R5: chỉ Admin huỷ phiếu nhập / xuất / chuyển đã hoàn thành; cửa hàng lấy từ phiên (R12).
const cancelRoute = defineRoute({
  method: 'post',
  path: '/inventory-docs/{id}/cancel',
  auth: 'admin',
  request: {
    params: IdParams,
    body: { content: { 'application/json': { schema: CancelDocInput } } },
  },
  responses: {
    200: { content: { 'application/json': { schema: CancelledDoc } }, description: 'Phiếu đã huỷ' },
    404: { description: 'Không tìm thấy phiếu' },
    409: { description: 'Phiếu đã huỷ trước đó, hoặc huỷ làm tồn âm (R3)' },
  },
})

export function registerInventoryDocRoutes(app: App): void {
  app.openapi(cancelRoute, async (c) =>
    c.json(
      await cancelInventoryDoc(c.var.deps, c.var.actor, c.req.valid('param').id, c.req.valid('json')),
      200,
    ),
  )
}
