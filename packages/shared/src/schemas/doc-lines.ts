import { z } from 'zod'
import { DocCancellation } from './cancel-doc'

/** Dòng hàng của phiếu kho khi đọc ra: kèm chữ hiển thị để không phải tải lại danh mục. */
export const DocLineView = z.object({
  productId: z.string(),
  productCode: z.string(),
  productName: z.string(),
  unit: z.string(),
  /** R9: số lượng × 1000. */
  quantity: z.number().int(),
})

/** Phiếu xuất và phiếu chuyển hoàn thành ngay khi lưu nên chỉ có hai trạng thái. */
const SettledDocStatus = z.enum(['DONE', 'CANCELLED'])

/** Trường chung của phiếu xuất / chuyển khi đọc đủ chi tiết. */
export const settledDocFields = {
  id: z.string(),
  docNo: z.string(),
  status: SettledDocStatus,
  warehouseId: z.string(),
  note: z.string(),
  createdBy: z.string(),
  createdAt: z.number().int(),
  cancellation: DocCancellation,
  items: z.array(DocLineView),
}

/** Trường chung của một dòng trong danh sách phiếu xuất / chuyển. */
export const settledSummaryFields = {
  id: z.string(),
  docNo: z.string(),
  status: SettledDocStatus,
  warehouseId: z.string(),
  createdAt: z.number().int(),
  itemCount: z.number().int(),
}
