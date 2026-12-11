import {
  LowStockList,
  StockMovementReport,
  StockMovementReportQuery,
  StockReport,
  StockReportQuery,
  StockReportWarehouses,
  StockValue,
  StockValueQuery,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import {
  getStockValue,
  listLowStock,
  listReportWarehouses,
  listStock,
  listStockMovementReport,
} from '../../services/stock-report'
import { defineRoute } from '../define-route'

// F7: mọi người đã đăng nhập xem được; phạm vi và cột giá vốn theo vai trò (R12).
const notFound = { 404: { description: 'Không tìm thấy kho' } }

const stockRoute = defineRoute({
  method: 'get',
  path: '/stock-report',
  auth: 'user',
  scopes: ['stock:read'],
  request: { query: StockReportQuery },
  responses: {
    200: { content: { 'application/json': { schema: StockReport } }, description: 'Tồn theo kho' },
    ...notFound,
  },
})

const valueRoute = defineRoute({
  method: 'get',
  path: '/stock-report/total-value',
  auth: 'admin',
  request: { query: StockValueQuery },
  responses: {
    200: { content: { 'application/json': { schema: StockValue } }, description: 'Tổng giá trị tồn' },
    ...notFound,
  },
})

const lowStockRoute = defineRoute({
  method: 'get',
  path: '/stock-report/low-stock',
  auth: 'user',
  scopes: ['stock:read'],
  request: { query: StockReportQuery },
  responses: {
    200: {
      content: { 'application/json': { schema: LowStockList } },
      description: 'Hàng dưới tồn tối thiểu',
    },
    ...notFound,
  },
})

const movementsRoute = defineRoute({
  method: 'get',
  path: '/stock-report/movements',
  auth: 'admin',
  request: { query: StockMovementReportQuery },
  responses: {
    200: {
      content: { 'application/json': { schema: StockMovementReport } },
      description: 'Xuất – nhập – tồn theo kỳ',
    },
    ...notFound,
  },
})

const warehousesRoute = defineRoute({
  method: 'get',
  path: '/stock-report/warehouses',
  auth: 'user',
  scopes: ['stock:read'],
  responses: {
    200: { content: { 'application/json': { schema: StockReportWarehouses } }, description: 'Kho được xem' },
  },
})

export function registerStockReportRoutes(app: App): void {
  app.openapi(stockRoute, async (c) =>
    c.json(await listStock(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(valueRoute, async (c) =>
    c.json(await getStockValue(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(lowStockRoute, async (c) =>
    c.json(await listLowStock(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(movementsRoute, async (c) =>
    c.json(await listStockMovementReport(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(warehousesRoute, async (c) => c.json(await listReportWarehouses(c.var.deps, c.var.actor), 200))
}
