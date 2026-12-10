import { z } from 'zod'

/** Một mặt hàng trong danh mục bán hàng gọn. R12: không có giá vốn. */
export const PosProduct = z
  .object({
    id: z.string(),
    code: z.string(),
    barcode: z.string(),
    name: z.string(),
    /** Tên bỏ dấu, để tìm trên trình duyệt. */
    nameUnaccent: z.string(),
    unit: z.string(),
    /** R9: giá bán ở cửa hàng đang làm việc, VNĐ. */
    price: z.number().int(),
    /** R9: tồn ở kho bán hàng, số lượng × 1000. */
    stock: z.number().int(),
    /** Chỉ `false` trong bản cập nhật: trình duyệt bỏ hàng này đi (R10). */
    isActive: z.boolean(),
  })
  .meta({ id: 'PosProduct' })

export type PosProduct = z.infer<typeof PosProduct>

export const PosCatalog = z
  .object({
    /** Kho bán hàng mà số tồn thuộc về; khác lần trước thì phải tải lại toàn bộ. */
    warehouseId: z.string(),
    /** Gửi lại ở `since` để chỉ lấy phần thay đổi. */
    syncedAt: z.number().int(),
    items: z.array(PosProduct),
  })
  .meta({ id: 'PosCatalog' })

export type PosCatalog = z.infer<typeof PosCatalog>

export const PosCatalogQuery = z.object({
  /** `syncedAt` của lần tải trước. Bỏ trống: mọi hàng đang bán. */
  since: z.coerce.number().int().min(0).optional(),
})

export type PosCatalogQuery = z.infer<typeof PosCatalogQuery>
