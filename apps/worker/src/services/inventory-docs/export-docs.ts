import type { CreateExportDocInput, ExportDoc } from '@kimhuyhoang/shared'
import type { Actor, ServiceDeps } from '../deps'
import { exportDocNotFound, readExportDoc } from './export-read'
import { assertWarehouseEligible, workingStore } from './rows'
import { saveSettledDoc } from './settled-doc'

/** F4: phiếu xuất hoàn thành ngay khi lưu, trừ tồn kho xuất (xem `saveSettledDoc`). */
export async function createExportDoc(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateExportDocInput,
): Promise<{ doc: ExportDoc; replayed: boolean }> {
  const storeId = workingStore(actor)
  await assertWarehouseEligible(deps.db, storeId, input.warehouseId)
  return saveSettledDoc(deps, actor, {
    storeId,
    id: input.id,
    type: 'EXPORT',
    docType: 'PX',
    fields: { reason: input.reason },
    warehouseId: input.warehouseId,
    note: input.note,
    items: input.items,
    movements: input.items.map(({ productId, quantity }) => ({
      productId,
      warehouseId: input.warehouseId,
      quantityChange: -quantity,
    })),
    read: (id) => readExportDoc(deps.db, storeId, id),
    notFound: exportDocNotFound,
  })
}
