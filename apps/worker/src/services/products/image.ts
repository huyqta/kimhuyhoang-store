import { DomainError, ErrorCode, PRODUCT_IMAGE_MAX_BYTES, type ProductForAdmin } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { runBatch } from '../../db/batch'
import { products } from '../../db/schema/catalog'
import { sniffImageType } from '../../lib/image-type'
import { logError } from '../../lib/logger'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { adminColumns, productExists, productNotFound } from './rows'

const objectKey = (imageKey: string) => `products/${imageKey}`

/** Dọn file không còn ai trỏ tới. Lỗi chỉ để lại file thừa, nên không làm hỏng thao tác đã xong. */
export async function discardImage({ bucket }: ServiceDeps, imageKey: string | null | undefined) {
  if (!imageKey) return
  try {
    await bucket.delete(objectKey(imageKey))
  } catch (error) {
    logError({ message: 'Không xoá được ảnh', imageKey, error: String(error) })
  }
}

/** Đổi `image_key` và ghi audit trong một batch (R2); trả hàng sau khi đổi và khoá ảnh cũ. */
async function swapImage(deps: ServiceDeps, actor: Actor, id: string, imageKey: string | null) {
  const action = imageKey ? 'product.image.set' : 'product.image.remove'
  const [[previous], [product]] = await runBatch(deps.db, [
    deps.db.select({ imageKey: products.imageKey }).from(products).where(eq(products.id, id)),
    deps.db
      .update(products)
      .set({ imageKey, updatedAt: deps.now() })
      .where(eq(products.id, id))
      .returning(adminColumns(actor)),
    buildAuditLog(deps, actor, { action, entity: 'product', entityId: id }, productExists(id)),
  ])
  if (!product) throw productNotFound()
  return { product, previousKey: previous?.imageKey }
}

function assertImage(contentType: string, bytes: Uint8Array) {
  if (bytes.byteLength > PRODUCT_IMAGE_MAX_BYTES) {
    throw new DomainError(ErrorCode.ValidationError, 'Ảnh lớn hơn 2 MB')
  }
  if (sniffImageType(bytes) !== contentType) {
    throw new DomainError(ErrorCode.ValidationError, 'Chỉ nhận ảnh JPEG, PNG hoặc WebP')
  }
}

export async function setProductImage(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  { contentType, bytes }: { contentType: string; bytes: Uint8Array },
): Promise<ProductForAdmin> {
  assertImage(contentType, bytes)

  // R2 không nằm trong batch được: tải lên khoá mới trước, ghi DB hỏng thì bỏ file vừa tải.
  const imageKey = deps.newId()
  await deps.bucket.put(objectKey(imageKey), bytes, { httpMetadata: { contentType } })
  try {
    const { product, previousKey } = await swapImage(deps, actor, id, imageKey)
    await discardImage(deps, previousKey)
    return product
  } catch (error) {
    await discardImage(deps, imageKey)
    throw error
  }
}

export async function removeProductImage(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
): Promise<ProductForAdmin> {
  const { product, previousKey } = await swapImage(deps, actor, id, null)
  await discardImage(deps, previousKey)
  return product
}

export async function getProductImage({ bucket }: ServiceDeps, imageKey: string) {
  const object = await bucket.get(objectKey(imageKey))
  if (!object) throw new DomainError(ErrorCode.NotFound, 'Không tìm thấy ảnh')
  // Lúc tải lên luôn ghi contentType; giá trị dự phòng chỉ cho file đặt vào bucket bằng tay.
  return { body: object.body, contentType: object.httpMetadata?.contentType ?? 'application/octet-stream' }
}
