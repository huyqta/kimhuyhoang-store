import { DebtLedger, DebtLedgerQuery, DebtorList, IdParams, PageQuery } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { listDebtors } from '../../services/customers'
import { getDebtLedger } from '../../services/debt'
import { defineRoute } from '../define-route'

// Khách và công nợ dùng chung toàn chuỗi nên không lọc theo cửa hàng (R11).
const ledgerRoute = defineRoute({
  method: 'get',
  path: '/customers/{id}/debt-ledger',
  auth: 'user',
  scopes: ['debt:read'],
  request: { params: IdParams, query: DebtLedgerQuery },
  responses: {
    200: { content: { 'application/json': { schema: DebtLedger } }, description: 'Sổ công nợ' },
    404: { description: 'Không tìm thấy khách' },
  },
})

const debtorsRoute = defineRoute({
  method: 'get',
  path: '/debtors',
  auth: 'user',
  scopes: ['debt:read'],
  request: { query: PageQuery },
  responses: {
    200: { content: { 'application/json': { schema: DebtorList } }, description: 'Khách đang nợ' },
  },
})

export function registerDebtRoutes(app: App): void {
  app.openapi(ledgerRoute, async (c) =>
    c.json(await getDebtLedger(c.var.deps, c.var.actor, c.req.valid('param').id, c.req.valid('query')), 200),
  )
  app.openapi(debtorsRoute, async (c) => c.json(await listDebtors(c.var.deps, c.req.valid('query')), 200))
}
