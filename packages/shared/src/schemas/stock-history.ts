import { z } from 'zod'
import { Id } from './id'
import { dateRangeFields, dateRangeOrder, DocListQuery, PageQuery, pagedOf, pageOf } from './pagination'

export const StockDocType = z.enum(['IMPORT', 'EXPORT', 'TRANSFER'])
export const StockDocStatus = z.enum(['DRAFT', 'DONE', 'CANCELLED'])

/** F6: lọc lịch sử phiếu kho. `warehouseId` khớp kho chính hoặc kho đích của phiếu chuyển. */
export const StockDocQuery = DocListQuery.extend({
  warehouseId: Id.optional(),
  type: StockDocType.optional(),
  status: StockDocStatus.optional(),
}).refine(...dateRangeOrder)

export type StockDocQuery = z.infer<typeof StockDocQuery>

const StockDocSummary = z.object({
  id: z.string(),
  docNo: z.string(),
  type: StockDocType,
  status: StockDocStatus,
  /** Lý do nhập / xuất; phiếu chuyển không có. */
  reason: z.string().nullable(),
  warehouseId: z.string(),
  /** Chỉ có ở phiếu chuyển. */
  toWarehouseId: z.string().nullable(),
  createdAt: z.number().int(),
  itemCount: z.number().int(),
})

export const StockDocList = pagedOf(StockDocSummary).meta({ id: 'StockDocList' })

export type StockDocList = z.infer<typeof StockDocList>

/** F6: thẻ kho của một hàng trong một kho. */
export const StockCardQuery = PageQuery.extend({
  productId: Id,
  warehouseId: Id,
  ...dateRangeFields,
}).refine(...dateRangeOrder)

export type StockCardQuery = z.infer<typeof StockCardQuery>

const StockCardLine = z.object({
  id: z.string(),
  createdAt: z.number().int(),
  /** R9: số lượng × 1000; dương là nhập, âm là xuất. */
  quantityChange: z.number().int(),
  /** Tồn sau biến động. */
  quantityAfter: z.number().int(),
  refType: z.enum(['INVOICE', 'INVENTORY_DOC']),
  refId: z.string(),
  /** Số chứng từ gây ra biến động: phiếu kho, hoá đơn hoặc phiếu trả. */
  docNo: z.string(),
  /** Loại phiếu kho; `null` với hoá đơn và phiếu trả. */
  docType: StockDocType.nullable(),
  /** F5: biến động do phiếu trả hàng (`refType` vẫn là `INVOICE`). */
  isReturn: z.boolean(),
  /** R5: dòng này là bút toán đảo do huỷ phiếu. */
  isReversal: z.boolean(),
})

export const StockCard = pageOf(StockCardLine)
  .extend({
    /** Tồn hiện tại trong bảng `stock`; dòng mới nhất của thẻ kho phải bằng số này (R1). */
    currentQuantity: z.number().int(),
  })
  .meta({ id: 'StockCard' })

export type StockCard = z.infer<typeof StockCard>
