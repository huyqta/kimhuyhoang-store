import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatch } from '../../db/batch'
import { products, storePrices } from '../../db/schema/catalog'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { discardImage } from './image'
import { productExists, productNotFound } from './rows'

/** Chỉ xoá được hàng chưa có giao dịch; còn lại phải ngừng kinh doanh (R10). */
export async function deleteProduct(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  const entry = { action: 'product.delete', entity: 'product', entityId: id }
  const [, , deleted] = await runBatch(
    deps.db,
    [
      buildAuditLog(deps, actor, entry, productExists(id)),
      // Giá riêng chỉ là cấu hình, không phải giao dịch.
      deps.db.delete(storePrices).where(eq(storePrices.productId, id)),
      deps.db.delete(products).where(eq(products.id, id)).returning({ imageKey: products.imageKey }),
    ],
    {
      // Tồn và dòng chứng từ trỏ tới hàng bằng khoá ngoại.
      [FOREIGN_KEY_FAILED]: () =>
        new DomainError(
          ErrorCode.ProductInUse,
          'Hàng đã có giao dịch nên không xoá được. Hãy ngừng kinh doanh.',
        ),
    },
  )
  const [product] = deleted
  if (!product) throw productNotFound()
  await discardImage(deps, product.imageKey)
}

async function setActive(deps: ServiceDeps, actor: Actor, id: string, isActive: boolean) {
  const action = isActive ? 'product.activate' : 'product.deactivate'
  const [, updated] = await runBatch(deps.db, [
    buildAuditLog(deps, actor, { action, entity: 'product', entityId: id }, productExists(id)),
    deps.db
      .update(products)
      .set({ isActive, updatedAt: deps.now() })
      .where(eq(products.id, id))
      .returning({ id: products.id }),
  ])
  if (updated.length === 0) throw productNotFound()
}

export const activateProduct = (deps: ServiceDeps, actor: Actor, id: string) =>
  setActive(deps, actor, id, true)

export const deactivateProduct = (deps: ServiceDeps, actor: Actor, id: string) =>
  setActive(deps, actor, id, false)
