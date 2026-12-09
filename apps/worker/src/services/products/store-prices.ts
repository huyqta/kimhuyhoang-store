import { DomainError, ErrorCode, type StorePrices, type UpdateStorePricesInput } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatch } from '../../db/batch'
import { products, storePrices } from '../../db/schema/catalog'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { productExists, productNotFound } from './rows'

const selectPrices = ({ db }: ServiceDeps, productId: string) =>
  db
    .select({ storeId: storePrices.storeId, salePrice: storePrices.salePrice })
    .from(storePrices)
    .where(eq(storePrices.productId, productId))
    .orderBy(storePrices.storeId)

export async function getStorePrices(deps: ServiceDeps, productId: string): Promise<StorePrices> {
  const product = await deps.db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .get()
  if (!product) throw productNotFound()
  return { items: await selectPrices(deps, productId) }
}

export async function setStorePrices(
  deps: ServiceDeps,
  actor: Actor,
  productId: string,
  input: UpdateStorePricesInput,
): Promise<StorePrices> {
  const now = deps.now()
  // Cả danh sách đi vào một tham số JSON: số câu lệnh không tăng theo số cửa hàng.
  const entries = sql`json_each(${JSON.stringify(input.prices)})`
  const removed = sql`${storePrices.storeId} IN
    (SELECT value ->> 'storeId' FROM ${entries} WHERE value ->> 'salePrice' IS NULL)`
  const audit = { action: 'product.store_prices', entity: 'product', entityId: productId, payload: input }

  const [, , , touched, items] = await runBatch(
    deps.db,
    [
      buildAuditLog(deps, actor, audit, productExists(productId)),
      deps.db.delete(storePrices).where(and(eq(storePrices.productId, productId), removed)),
      deps.db
        .insert(storePrices)
        // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
        .select(
          sql`SELECT value ->> 'storeId', ${productId}, value ->> 'salePrice', ${now} FROM ${entries}
            WHERE value ->> 'salePrice' IS NOT NULL AND ${productExists(productId)}`,
        )
        .onConflictDoUpdate({
          target: [storePrices.storeId, storePrices.productId],
          set: { salePrice: sql`excluded.sale_price`, updatedAt: now },
        }),
      // Bỏ giá riêng không để lại dòng nào, nên mốc thay đổi nằm ở hàng.
      deps.db
        .update(products)
        .set({ updatedAt: now })
        .where(eq(products.id, productId))
        .returning({ id: products.id }),
      selectPrices(deps, productId),
    ],
    // Hàng không có thì không dòng nào được chèn, nên khoá ngoại hỏng chỉ có thể do cửa hàng.
    { [FOREIGN_KEY_FAILED]: () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy cửa hàng') },
  )
  if (touched.length === 0) throw productNotFound()
  return { items }
}
