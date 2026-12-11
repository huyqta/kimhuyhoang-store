import { Dashboard, StoreComparison } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { compareStores, getDashboard } from '../../services/dashboard'
import { defineRoute } from '../define-route'

const dashboardRoute = defineRoute({
  method: 'get',
  path: '/dashboard',
  auth: 'user',
  responses: {
    200: { content: { 'application/json': { schema: Dashboard } }, description: 'Số liệu hôm nay' },
  },
})

const storesRoute = defineRoute({
  method: 'get',
  path: '/dashboard/stores',
  auth: 'admin',
  responses: {
    200: {
      content: { 'application/json': { schema: StoreComparison } },
      description: 'So sánh doanh số hôm nay giữa các cửa hàng',
    },
  },
})

export function registerDashboardRoutes(app: App): void {
  app.openapi(dashboardRoute, async (c) => c.json(await getDashboard(c.var.deps, c.var.actor), 200))
  app.openapi(storesRoute, async (c) => c.json(await compareStores(c.var.deps), 200))
}
