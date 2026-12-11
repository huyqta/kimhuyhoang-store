import { SalesReport, SalesReportQuery, TopProducts, TopProductsQuery } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getSalesReport, listTopProducts } from '../../services/sales-report'
import { defineRoute } from '../define-route'

// F7: có giá vốn và lãi gộp nên chỉ Admin (R12).
const summaryRoute = defineRoute({
  method: 'get',
  path: '/sales-report',
  auth: 'admin',
  request: { query: SalesReportQuery },
  responses: {
    200: {
      content: { 'application/json': { schema: SalesReport } },
      description: 'Doanh thu, giá vốn, lãi gộp',
    },
  },
})

const topProductsRoute = defineRoute({
  method: 'get',
  path: '/sales-report/top-products',
  auth: 'admin',
  request: { query: TopProductsQuery },
  responses: {
    200: { content: { 'application/json': { schema: TopProducts } }, description: 'Hàng bán chạy' },
  },
})

export function registerSalesReportRoutes(app: App): void {
  app.openapi(summaryRoute, async (c) =>
    c.json(await getSalesReport(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(topProductsRoute, async (c) =>
    c.json(await listTopProducts(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
}
