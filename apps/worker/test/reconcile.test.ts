// Tách khỏi invariants.test.ts: các test này cố ý để lại dữ liệu lệch trong DB của file.
import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { changeStock, createProduct, createWarehouse } from './factories/catalog'
import { createDebtor } from './factories/customers'
import { mismatches } from './factories/reconcile'
import { createUser } from './factories/users'

const addMovement = async (productId: string, warehouseId: string, change: number) =>
  env.DB.prepare(
    `INSERT INTO stock_movements (id, product_id, warehouse_id, quantity_change, quantity_after,
       ref_type, ref_id, created_by, created_at)
     VALUES (?1, ?2, ?3, ?4, ?4, 'INVENTORY_DOC', ?1, ?5, 0)`,
  )
    .bind(newUuid(), productId, warehouseId, change, (await createUser()).id)
    .run()

describe('đối soát phát hiện lệch', () => {
  it('R1: tồn có số mà không có dòng sổ nào', async () => {
    const productId = await createProduct()
    const warehouseId = await createWarehouse()
    await changeStock(productId, warehouseId, 3000).run()

    expect(await mismatches()).toContainEqual({
      id: productId,
      warehouse_id: warehouseId,
      stored: 3000,
      ledger: 0,
    })
  })

  it('R1: có dòng sổ mà thiếu dòng tồn', async () => {
    const productId = await createProduct()
    const warehouseId = await createWarehouse()
    await addMovement(productId, warehouseId, 2000)

    expect(await mismatches()).toContainEqual({
      id: productId,
      warehouse_id: warehouseId,
      stored: 0,
      ledger: 2000,
    })
  })

  it('R11: dư nợ khác tổng sổ công nợ', async () => {
    const customerId = await createDebtor(0, { debtBalance: 5000 })

    expect(await mismatches()).toContainEqual({
      id: customerId,
      warehouse_id: null,
      stored: 5000,
      ledger: 0,
    })
  })
})
