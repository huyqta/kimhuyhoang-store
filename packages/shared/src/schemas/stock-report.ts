import { z } from 'zod'
import { Id } from './id'
import { dateRangeOrder, PageQuery, pageOf } from './pagination'

/** F7: bộ lọc báo cáo tồn kho. */
export const StockReportQuery = PageQuery.extend({
  /** R12: chỉ có tác dụng với Admin; nhân viên luôn xem cửa hàng đang làm việc, lấy từ phiên. */
  storeId: Id.optional(),
  warehouseId: Id.optional(),
  /** Gồm cả các nhóm con. */
  categoryId: Id.optional(),
})

export type StockReportQuery = z.infer<typeof StockReportQuery>

export const StockValueQuery = StockReportQuery.omit({ limit: true, cursor: true })

export type StockValueQuery = z.infer<typeof StockValueQuery>

/** Tổng giá trị tồn khớp bộ lọc: cộng giá trị đã làm tròn của từng dòng. Chỉ Admin. */
export const StockValue = z.object({ totalValue: z.number().int() }).meta({ id: 'StockValue' })

export type StockValue = z.infer<typeof StockValue>

const productFields = {
  code: z.string(),
  name: z.string(),
  unit: z.string(),
  categoryId: z.string().nullable(),
}

/** R12: nhân viên không nhận giá vốn và giá trị tồn. */
export const StockLineForUser = z
  .object({
    /** `<productId>:<warehouseId>`. */
    id: z.string(),
    productId: z.string(),
    ...productFields,
    /** R10: hàng đã ngừng kinh doanh còn tồn vẫn có trong báo cáo. */
    isActive: z.boolean(),
    warehouseId: z.string(),
    warehouseName: z.string(),
    /** `null`: kho tổng. */
    storeName: z.string().nullable(),
    /** R9: số lượng × 1000; âm khi kho cho phép tồn âm. */
    quantity: z.number().int(),
  })
  .meta({ id: 'StockLineForUser' })

export const StockLineForAdmin = StockLineForUser.extend({
  costPrice: z.number().int(),
  /** Số lượng × giá vốn, làm tròn về đồng; âm khi tồn âm. */
  stockValue: z.number().int(),
}).meta({ id: 'StockLineForAdmin' })

export type StockLineForAdmin = z.infer<typeof StockLineForAdmin>

// Bản Admin đứng trước: zod lấy nhánh khớp đầu tiên và bỏ trường lạ.
export const StockLine = z.union([StockLineForAdmin, StockLineForUser]).meta({ id: 'StockLine' })

export type StockLine = z.infer<typeof StockLine>

export const StockReport = pageOf(StockLine).meta({ id: 'StockReport' })

export type StockReport = z.infer<typeof StockReport>

/** F7: hàng đang kinh doanh có tổng tồn (trong phạm vi lọc) thấp hơn tồn tối thiểu. */
export const LowStockLine = z.object({
  /** Id của hàng. */
  id: z.string(),
  ...productFields,
  quantity: z.number().int(),
  minStock: z.number().int(),
})

export const LowStockList = pageOf(LowStockLine).meta({ id: 'LowStockList' })

export type LowStockList = z.infer<typeof LowStockList>

/** F7: báo cáo xuất – nhập – tồn. Kỳ là ngày giờ Việt Nam, tính cả hai đầu. */
export const StockMovementReportQuery = StockReportQuery.extend({
  from: z.iso.date(),
  to: z.iso.date(),
}).refine(...dateRangeOrder)

export type StockMovementReportQuery = z.infer<typeof StockMovementReportQuery>

/** Số lượng × 1000 (R9), cộng trên các kho trong phạm vi lọc. */
const StockMovementLine = z.object({
  /** Id của hàng. */
  id: z.string(),
  ...productFields,
  isActive: z.boolean(),
  openingQuantity: z.number().int(),
  inQuantity: z.number().int(),
  /** Số dương. */
  outQuantity: z.number().int(),
  closingQuantity: z.number().int(),
})

export const StockMovementReport = pageOf(StockMovementLine).meta({ id: 'StockMovementReport' })

export type StockMovementReport = z.infer<typeof StockMovementReport>

/** Kho người dùng được xem trong báo cáo, cho ô lọc. */
export const StockReportWarehouses = z
  .object({
    items: z.array(z.object({ id: z.string(), name: z.string(), storeId: z.string().nullable() })),
  })
  .meta({ id: 'StockReportWarehouses' })

export type StockReportWarehouses = z.infer<typeof StockReportWarehouses>
