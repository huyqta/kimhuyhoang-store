import { z } from 'zod'
import { LowStockLine } from './stock-report'

/** Bán và trả trong một ngày. Doanh thu sau trả hàng = `revenue - returnTotal`, có thể âm. */
export const SalesSummary = z
  .object({
    /** R9: VNĐ, tổng hoá đơn bán chưa huỷ có ngày bán trong ngày. */
    revenue: z.number().int(),
    invoiceCount: z.number().int(),
    /** R9: VNĐ, tổng phiếu trả chưa huỷ lập trong ngày (kể cả trả hàng của hoá đơn ngày trước). */
    returnTotal: z.number().int(),
  })
  .meta({ id: 'SalesSummary' })

export type SalesSummary = z.infer<typeof SalesSummary>

/** Số liệu hôm nay (giờ Việt Nam). R12: nhân viên chỉ tính hoá đơn của mình ở cửa hàng đang làm việc. */
export const Dashboard = SalesSummary.extend({
  /** R11: tổng nợ của mọi khách, toàn chuỗi. */
  totalDebt: z.number().int(),
  lowStockCount: z.number().int(),
  /** Vài mặt hàng sắp hết đầu tiên. */
  lowStock: z.array(LowStockLine),
}).meta({ id: 'Dashboard' })

export type Dashboard = z.infer<typeof Dashboard>

/** Chỉ Admin: số hôm nay của từng cửa hàng đang hoạt động. */
export const StoreComparison = z
  .object({
    items: z.array(SalesSummary.extend({ storeId: z.string(), storeName: z.string() })),
  })
  .meta({ id: 'StoreComparison' })

export type StoreComparison = z.infer<typeof StoreComparison>
