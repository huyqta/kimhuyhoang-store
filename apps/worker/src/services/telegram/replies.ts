import { formatVnDate, ProductQuery } from '@kimhuyhoang/shared'
import { listTopDebtors } from '../customers'
import { compareStores } from '../dashboard'
import { getTotalReceivable } from '../debt'
import type { ServiceDeps } from '../deps'
import { listProducts } from '../products'
import { listStockOfProducts } from '../stock-report'
import type { Command } from './command'
import { debtMessage, HELP, salesMessage, stockMessage } from './messages'
import { FAMILY_VIEWER } from './viewer'

const PRODUCT_LIMIT = 5
const DEBTOR_LIMIT = 10
const QUERY_MAX_LENGTH = 100

async function stockReply(deps: ServiceDeps, query: string): Promise<string> {
  const search = ProductQuery.parse({ q: query.slice(0, QUERY_MAX_LENGTH), limit: PRODUCT_LIMIT })
  // R12: đọc bằng bộ cột của nhân viên nên giá vốn không được lấy ra.
  const found = await listProducts(deps, { ...FAMILY_VIEWER, role: 'USER' }, search)
  const ids = found.items.map((product) => product.id)
  const lines = await listStockOfProducts(deps, ids)
  const products = found.items.map((product) => ({
    ...product,
    warehouses: lines.filter((line) => line.productId === product.id),
  }))
  return stockMessage(query, products, found.nextCursor !== null)
}

export async function salesReply(deps: ServiceDeps): Promise<string> {
  const { items } = await compareStores(deps)
  return `Doanh thu ngày ${formatVnDate(deps.now())}\n${salesMessage(items)}`
}

async function debtReply(deps: ServiceDeps): Promise<string> {
  const [total, debtors] = await Promise.all([getTotalReceivable(deps), listTopDebtors(deps, DEBTOR_LIMIT)])
  return debtMessage(total, debtors)
}

export function replyTo(deps: ServiceDeps, command: Command): Promise<string> {
  switch (command.name) {
    case 'stock':
      return stockReply(deps, command.query)
    case 'revenue':
      return salesReply(deps)
    case 'debt':
      return debtReply(deps)
    case 'help':
      return Promise.resolve(HELP)
  }
}
