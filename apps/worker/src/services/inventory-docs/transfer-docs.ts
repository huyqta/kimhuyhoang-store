import { type CreateTransferDocInput, DomainError, ErrorCode, type TransferDoc } from '@kimhuyhoang/shared'
import type { Actor, ServiceDeps } from '../deps'
import { assertWarehouseActive, assertWarehouseEligible, workingStore } from './rows'
import { saveSettledDoc } from './settled-doc'
import { readTransferDoc, transferDocNotFound } from './transfer-read'

/**
 * F4, R7: phiếu chuyển hoàn thành ngay khi lưu, trong một batch (xem `saveSettledDoc`): ghi sổ
 * trừ kho nguồn rồi cộng kho đích. Không đụng giá vốn, không tạo hoá đơn.
 */
export async function createTransferDoc(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateTransferDocInput,
): Promise<{ doc: TransferDoc; replayed: boolean }> {
  const storeId = workingStore(actor)
  const { warehouseId, toWarehouseId, items } = input
  if (warehouseId === toWarehouseId) {
    throw new DomainError(ErrorCode.ValidationError, 'Kho nguồn và kho đích phải khác nhau')
  }
  await assertWarehouseEligible(deps.db, storeId, warehouseId)
  await assertWarehouseActive(deps.db, toWarehouseId)
  const move = (to: string, sign: 1 | -1) =>
    items.map(({ productId, quantity }) => ({ productId, warehouseId: to, quantityChange: sign * quantity }))
  return saveSettledDoc(deps, actor, {
    storeId,
    id: input.id,
    type: 'TRANSFER',
    docType: 'CK',
    fields: { toWarehouseId },
    warehouseId,
    note: input.note,
    items,
    movements: [...move(warehouseId, -1), ...move(toWarehouseId, 1)],
    read: (id) => readTransferDoc(deps.db, storeId, id),
    notFound: transferDocNotFound,
  })
}
