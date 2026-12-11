import { DebtMovementQuery, DebtMovementReport, DebtReport, DebtReportQuery } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getDebtMovements, getDebtReport } from '../../services/debt-report'
import { defineRoute } from '../define-route'

// F7: số liệu toàn chuỗi nên chỉ Admin (R12).
const outstandingRoute = defineRoute({
  method: 'get',
  path: '/debt-report',
  auth: 'admin',
  request: { query: DebtReportQuery },
  responses: {
    200: {
      content: { 'application/json': { schema: DebtReport } },
      description: 'Nợ phải thu theo cửa hàng và tuổi nợ',
    },
  },
})

const movementsRoute = defineRoute({
  method: 'get',
  path: '/debt-report/movements',
  auth: 'admin',
  request: { query: DebtMovementQuery },
  responses: {
    200: {
      content: { 'application/json': { schema: DebtMovementReport } },
      description: 'Nợ phát sinh và thu nợ trong kỳ',
    },
  },
})

export function registerDebtReportRoutes(app: App): void {
  app.openapi(outstandingRoute, async (c) =>
    c.json(await getDebtReport(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(movementsRoute, async (c) =>
    c.json(await getDebtMovements(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
}
