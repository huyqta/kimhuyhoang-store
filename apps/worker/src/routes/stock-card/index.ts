import { StockCard, StockCardQuery } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getStockCard } from '../../services/stock-history'
import { defineRoute } from '../define-route'

// F6: chỉ Admin xem thẻ kho; cửa hàng lấy từ phiên (R12).
const stockCardRoute = defineRoute({
  method: 'get',
  path: '/stock-card',
  auth: 'admin',
  request: { query: StockCardQuery },
  responses: {
    200: { content: { 'application/json': { schema: StockCard } }, description: 'Thẻ kho' },
    404: { description: 'Không tìm thấy kho' },
  },
})

export function registerStockCardRoutes(app: App): void {
  app.openapi(stockCardRoute, async (c) =>
    c.json(await getStockCard(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
}
