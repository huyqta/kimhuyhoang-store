import { z } from 'zod'
import { periodFields, withPeriodRules } from './report-period'

export const TOP_PRODUCTS_LIMIT = 20

export const SalesReportGroup = z.enum(['day', 'month', 'store'])

export type SalesReportGroup = z.infer<typeof SalesReportGroup>

/** F7: báo cáo bán hàng. Chỉ Admin (R12). */
export const SalesReportQuery = withPeriodRules(
  z.object({ ...periodFields, groupBy: SalesReportGroup.default('day') }),
)

export type SalesReportQuery = z.infer<typeof SalesReportQuery>

export const TopProductsQuery = withPeriodRules(z.object(periodFields))

export type TopProductsQuery = z.infer<typeof TopProductsQuery>

/** R9: VNĐ. Chỉ tính chứng từ chưa huỷ (R5). */
const SalesFigures = z
  .object({
    invoiceCount: z.number().int(),
    /** Tổng hoá đơn bán, theo ngày bán. */
    salesTotal: z.number().int(),
    /** Tổng phiếu trả, theo ngày lập phiếu. */
    returnTotal: z.number().int(),
    /** Doanh thu: `salesTotal - returnTotal`, có thể âm. */
    revenue: z.number().int(),
    /** Giá vốn lúc bán (R6) của hàng bán trừ hàng trả, làm tròn về đồng ở từng dòng. */
    cost: z.number().int(),
    /** Lãi gộp: `revenue - cost`. */
    grossProfit: z.number().int(),
  })
  .meta({ id: 'SalesFigures' })

export type SalesFigures = z.infer<typeof SalesFigures>

export const SalesReport = z
  .object({
    /** Chỉ gồm ngày, tháng hoặc cửa hàng có chứng từ trong kỳ. */
    items: z.array(
      SalesFigures.extend({
        /** `YYYY-MM-DD`, `YYYY-MM` hoặc id cửa hàng, theo `groupBy`. */
        key: z.string(),
        /** Chỉ có khi nhóm theo cửa hàng. */
        storeName: z.string().nullable(),
      }),
    ),
    totals: SalesFigures,
  })
  .meta({ id: 'SalesReport' })

export type SalesReport = z.infer<typeof SalesReport>

/** F7: hàng bán chạy, xếp theo tiền hàng. */
export const TopProducts = z
  .object({
    items: z.array(
      z.object({
        /** Id của hàng. */
        id: z.string(),
        code: z.string(),
        name: z.string(),
        unit: z.string(),
        /** R10: hàng đã ngừng kinh doanh vẫn có trong báo cáo. */
        isActive: z.boolean(),
        /** Số lượng bán trừ số trả, × 1000 (R9). */
        quantity: z.number().int(),
        /** Tiền hàng bán trừ hàng trả, đã trừ giảm giá dòng, chưa trừ giảm giá cả đơn. */
        amount: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'TopProducts' })

export type TopProducts = z.infer<typeof TopProducts>
