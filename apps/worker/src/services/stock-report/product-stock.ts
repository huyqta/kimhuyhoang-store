import { stockOfProductsQuery } from '../../db/queries/stock-report'
import type { ServiceDeps } from '../deps'

/** Tồn khác 0 của các hàng đưa vào, ở mọi kho. Không lọc theo cửa hàng: nơi gọi phải có quyền đó. */
export async function listStockOfProducts({ db }: ServiceDeps, productIds: string[]) {
  return productIds.length > 0 ? stockOfProductsQuery(db, productIds) : []
}
