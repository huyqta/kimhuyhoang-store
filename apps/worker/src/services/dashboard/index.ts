import {
  type Dashboard,
  type SalesSummary,
  type StoreComparison,
  toVnDateString,
  vnDayRange,
} from '@kimhuyhoang/shared'
import { and, eq } from 'drizzle-orm'
import { doneWithin, salesSummaryColumns, soldBy, storeComparisonQuery } from '../../db/queries/daily-sales'
import { invoices } from '../../db/schema/sales'
import { getTotalReceivable } from '../debt'
import type { Actor, ServiceDeps } from '../deps'
import { workingStore } from '../inventory-docs'
import { summarizeLowStock } from '../stock-report'

const LOW_STOCK_PREVIEW = 5

const today = (deps: ServiceDeps) => vnDayRange(toVnDateString(deps.now()))

/**
 * Màn Tổng quan. Phạm vi doanh số trùng với lịch sử bán hàng (F6): cửa hàng đang làm việc, nhân
 * viên chỉ tính hoá đơn của mình (R12).
 */
export async function getDashboard(deps: ServiceDeps, actor: Actor): Promise<Dashboard> {
  const [sales, totalDebt, lowStock] = await Promise.all([
    todaySales(deps, actor),
    getTotalReceivable(deps),
    summarizeLowStock(deps, actor, LOW_STOCK_PREVIEW),
  ])
  return { ...sales, totalDebt, lowStockCount: lowStock.count, lowStock: lowStock.items }
}

const NO_SALES: SalesSummary = { revenue: 0, invoiceCount: 0, returnTotal: 0 }

async function todaySales(deps: ServiceDeps, actor: Actor): Promise<SalesSummary> {
  // Mới cài đặt, Admin chưa có cửa hàng nào vẫn vào được ứng dụng: không báo lỗi ở trang đầu.
  if (actor.role === 'ADMIN' && !actor.currentStoreId) return NO_SALES
  const where = and(
    eq(invoices.storeId, workingStore(actor)),
    doneWithin(today(deps)),
    actor.role === 'ADMIN' ? undefined : soldBy(actor.userId),
  )
  const sales = await deps.db.select(salesSummaryColumns).from(invoices).where(where).get()
  return sales ?? NO_SALES
}

/** Số hôm nay của từng cửa hàng đang hoạt động, kể cả cửa hàng chưa bán được gì. Route chỉ cho Admin. */
export async function compareStores(deps: ServiceDeps): Promise<StoreComparison> {
  return { items: await storeComparisonQuery(deps.db, today(deps)) }
}
