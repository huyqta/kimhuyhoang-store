import { sql } from 'drizzle-orm'

/**
 * Giá bán hiệu lực của dòng `products` đang truy vấn tại một cửa hàng: giá riêng nếu có, không thì
 * giá chung. `storeId` rỗng: giá chung. Tên bảng viết thẳng vì Drizzle bỏ tiền tố bảng.
 */
export const effectiveSalePrice = (storeId: string | null) =>
  sql<number>`coalesce((SELECT sp.sale_price FROM store_prices AS sp
    WHERE sp.store_id = ${storeId} AND sp.product_id = products.id), products.sale_price)`
