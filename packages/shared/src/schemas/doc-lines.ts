import { z } from 'zod'

/** Dòng hàng của phiếu kho khi đọc ra: kèm chữ hiển thị để không phải tải lại danh mục. */
export const DocLineView = z.object({
  productId: z.string(),
  productCode: z.string(),
  productName: z.string(),
  unit: z.string(),
  /** R9: số lượng × 1000. */
  quantity: z.number().int(),
})
