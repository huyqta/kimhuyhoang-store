import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createProduct, createStore, createWarehouse } from '../factories/catalog'

const run = (query: string, ...values: unknown[]) =>
  env.DB.prepare(query)
    .bind(...values)
    .run()

const insertUser = async () => {
  const id = newUuid()
  await run(
    `INSERT INTO users (id, username, password_hash, full_name, role) VALUES (?, ?, 'x', 'Thử', 'ADMIN')`,
    id,
    id.toLowerCase(),
  )
  return id
}

interface DocOverrides {
  type?: string
  status?: string
  docNo?: string
  toWarehouseId?: string | null
  cancelledBy?: string | null
  cancelledAt?: number | null
}

describe('schema phiếu kho và sổ biến động', () => {
  let storeId: string
  let warehouseId: string
  let userId: string

  beforeEach(async () => {
    storeId = await createStore()
    warehouseId = await createWarehouse({ storeId })
    userId = await insertUser()
  })

  const insertDoc = (overrides: DocOverrides = {}, id = newUuid()) =>
    run(
      `INSERT INTO inventory_docs
         (id, doc_no, store_id, type, warehouse_id, to_warehouse_id, status, created_by, created_at, cancelled_by, cancelled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      id,
      overrides.docNo ?? id,
      storeId,
      overrides.type ?? 'IMPORT',
      warehouseId,
      overrides.toWarehouseId ?? null,
      overrides.status ?? 'DONE',
      userId,
      overrides.cancelledBy ?? null,
      overrides.cancelledAt ?? null,
    )

  const insertItem = (docId: string, productId: string, quantity: number, unitPrice = 0) =>
    run(
      'INSERT INTO inventory_doc_items (id, doc_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?, ?)',
      newUuid(),
      docId,
      productId,
      quantity,
      unitPrice,
    )

  const insertMovement = (productId: string, change: number, after: number, refType = 'INVENTORY_DOC') =>
    run(
      `INSERT INTO stock_movements
         (id, product_id, warehouse_id, quantity_change, quantity_after, ref_type, ref_id, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      newUuid(),
      productId,
      warehouseId,
      change,
      after,
      refType,
      newUuid(),
      userId,
    )

  describe('inventory_docs', () => {
    it('nhận phiếu nhập, xuất, chuyển kho hợp lệ', async () => {
      const toWarehouseId = await createWarehouse({ storeId })

      await insertDoc({ type: 'IMPORT' })
      await insertDoc({ type: 'EXPORT' })
      await insertDoc({ type: 'TRANSFER', toWarehouseId })
    })

    it('R8: doc_no không trùng', async () => {
      await insertDoc({ docNo: 'PN-CH01-000001' })

      await expect(insertDoc({ docNo: 'PN-CH01-000001' })).rejects.toThrow('UNIQUE constraint failed')
    })

    it('type và status chỉ nhận giá trị trong đặc tả', async () => {
      await expect(insertDoc({ type: 'ADJUST' })).rejects.toThrow('CHECK constraint failed')
      await expect(insertDoc({ status: 'PENDING' })).rejects.toThrow('CHECK constraint failed')
    })

    it('chuyển kho cần kho đích khác kho nguồn', async () => {
      await expect(insertDoc({ type: 'TRANSFER' })).rejects.toThrow('CHECK constraint failed')
      await expect(insertDoc({ type: 'TRANSFER', toWarehouseId: warehouseId })).rejects.toThrow(
        'CHECK constraint failed',
      )
    })

    it('phiếu nhập, xuất không có kho đích', async () => {
      const toWarehouseId = await createWarehouse({ storeId })

      await expect(insertDoc({ type: 'IMPORT', toWarehouseId })).rejects.toThrow('CHECK constraint failed')
      await expect(insertDoc({ type: 'EXPORT', toWarehouseId })).rejects.toThrow('CHECK constraint failed')
    })

    it('R5: thông tin huỷ đi cùng trạng thái CANCELLED', async () => {
      await insertDoc({ status: 'CANCELLED', cancelledBy: userId, cancelledAt: 1 })

      await expect(insertDoc({ status: 'CANCELLED' })).rejects.toThrow('CHECK constraint failed')
      await expect(insertDoc({ status: 'DONE', cancelledBy: userId, cancelledAt: 1 })).rejects.toThrow(
        'CHECK constraint failed',
      )
    })

    it('khoá ngoại: cửa hàng và kho phải tồn tại', async () => {
      await expect(
        run(
          `INSERT INTO inventory_docs (id, doc_no, store_id, type, warehouse_id, status, created_by, created_at)
           VALUES ('d', 'd', 'none', 'IMPORT', ?, 'DONE', ?, 0)`,
          warehouseId,
          userId,
        ),
      ).rejects.toThrow('FOREIGN KEY constraint failed')
    })
  })

  describe('inventory_doc_items', () => {
    it('nhận dòng hàng hợp lệ', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DRAFT' }, docId)

      await insertItem(docId, await createProduct(), 2500, 15000)
    })

    it('R9: số lượng phải là số nguyên dương', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DRAFT' }, docId)
      const product = await createProduct()

      await expect(insertItem(docId, product, 0)).rejects.toThrow('CHECK constraint failed')
      await expect(insertItem(docId, product, -1000)).rejects.toThrow('CHECK constraint failed')
      await expect(insertItem(docId, product, 1500.5)).rejects.toThrow('CHECK constraint failed')
    })

    it('R9: đơn giá là số nguyên không âm', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DRAFT' }, docId)
      const product = await createProduct()

      await expect(insertItem(docId, product, 1000, -1)).rejects.toThrow('CHECK constraint failed')
      await expect(insertItem(docId, product, 1000, 99.5)).rejects.toThrow('CHECK constraint failed')
    })

    it('dòng hàng phải thuộc một phiếu có thật', async () => {
      await expect(insertItem('none', await createProduct(), 1000)).rejects.toThrow(
        'FOREIGN KEY constraint failed',
      )
    })

    it('R5: không thêm, sửa, xoá dòng hàng của phiếu đã hoàn thành', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DRAFT' }, docId)
      await insertItem(docId, await createProduct(), 1000)
      await run(`UPDATE inventory_docs SET status = 'DONE' WHERE id = ?`, docId)

      await expect(insertItem(docId, await createProduct(), 1000)).rejects.toThrow('DOCUMENT_COMPLETED')
      await expect(
        run('UPDATE inventory_doc_items SET quantity = 2000 WHERE doc_id = ?', docId),
      ).rejects.toThrow('DOCUMENT_COMPLETED')
      await expect(run('DELETE FROM inventory_doc_items WHERE doc_id = ?', docId)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
    })

    it('R5: phiếu hoàn thành chỉ được chuyển sang CANCELLED, phiếu đã huỷ không đổi nữa', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DONE' }, docId)

      await expect(run(`UPDATE inventory_docs SET status = 'DRAFT' WHERE id = ?`, docId)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
      await run(
        `UPDATE inventory_docs SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = 1 WHERE id = ?`,
        userId,
        docId,
      )
      await expect(run(`UPDATE inventory_docs SET note = 'x' WHERE id = ?`, docId)).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
    })

    it('R5: lệnh huỷ không được đổi cột nào ngoài trạng thái và thông tin huỷ', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DONE' }, docId)
      const otherStoreId = await createStore()
      const otherWarehouseId = await createWarehouse({ storeId })
      const otherUserId = await insertUser()
      const cancelWith = (assignment: string, value: unknown) =>
        run(
          `UPDATE inventory_docs SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = 1, ${assignment} WHERE id = ?`,
          userId,
          value,
          docId,
        )

      const changes: [string, unknown][] = [
        ['id = ?', newUuid()],
        ['doc_no = ?', 'PN-KHAC'],
        ['store_id = ?', otherStoreId],
        ['type = ?', 'EXPORT'],
        ['reason = ?', 'OPENING_STOCK'],
        ['warehouse_id = ?', otherWarehouseId],
        ['supplier_name = ?', 'Khác'],
        ['note = ?', 'sửa lén'],
        ['created_by = ?', otherUserId],
        ['created_at = ?', 99],
      ]
      for (const [assignment, value] of changes) {
        await expect(cancelWith(assignment, value), assignment).rejects.toThrow('DOCUMENT_COMPLETED')
      }
    })

    it('R5: lệnh huỷ phiếu chuyển kho không được đổi kho đích', async () => {
      const docId = newUuid()
      await insertDoc({ type: 'TRANSFER', toWarehouseId: await createWarehouse({ storeId }) }, docId)

      await expect(
        run(
          `UPDATE inventory_docs SET status = 'CANCELLED', cancelled_by = ?, cancelled_at = 1, to_warehouse_id = ? WHERE id = ?`,
          userId,
          await createWarehouse({ storeId }),
          docId,
        ),
      ).rejects.toThrow('DOCUMENT_COMPLETED')
    })

    it('R5: không xoá được phiếu đã hoàn thành hoặc đã huỷ, kể cả khi không có dòng hàng', async () => {
      const doneId = newUuid()
      await insertDoc({ status: 'DONE' }, doneId)
      const cancelledId = newUuid()
      await insertDoc({ status: 'CANCELLED', cancelledBy: userId, cancelledAt: 1 }, cancelledId)

      for (const docId of [doneId, cancelledId]) {
        await expect(run('DELETE FROM inventory_docs WHERE id = ?', docId)).rejects.toThrow(
          'DOCUMENT_COMPLETED',
        )
      }
    })

    it('R5: phiếu nháp vẫn xoá được sau khi xoá dòng hàng', async () => {
      const docId = newUuid()
      await insertDoc({ status: 'DRAFT' }, docId)
      await insertItem(docId, await createProduct(), 1000)

      await run('DELETE FROM inventory_doc_items WHERE doc_id = ?', docId)
      await run('DELETE FROM inventory_docs WHERE id = ?', docId)

      const left = await env.DB.prepare('SELECT id FROM inventory_docs WHERE id = ?').bind(docId).first()
      expect(left).toBeNull()
    })
  })

  describe('stock_movements', () => {
    it('R1: nhận biến động tăng và giảm', async () => {
      const product = await createProduct()

      await insertMovement(product, 5000, 5000)
      await insertMovement(product, -2000, 3000)
      await insertMovement(product, -1000, 2000, 'INVOICE')
    })

    it('R1: dòng sổ đã ghi không sửa, không xoá được', async () => {
      await insertMovement(await createProduct(), 5000, 5000)

      await expect(run('UPDATE stock_movements SET quantity_change = 1000')).rejects.toThrow(
        'DOCUMENT_COMPLETED',
      )
      await expect(run('DELETE FROM stock_movements')).rejects.toThrow('DOCUMENT_COMPLETED')
    })

    it('R9: biến động là số nguyên khác 0', async () => {
      const product = await createProduct()

      await expect(insertMovement(product, 0, 0)).rejects.toThrow('CHECK constraint failed')
      await expect(insertMovement(product, 1.5, 1)).rejects.toThrow('CHECK constraint failed')
      await expect(insertMovement(product, 1000, 0.5)).rejects.toThrow('CHECK constraint failed')
    })

    it('ref_type chỉ nhận INVOICE hoặc INVENTORY_DOC', async () => {
      const product = await createProduct()

      await expect(insertMovement(product, 1000, 1000, 'OTHER')).rejects.toThrow('CHECK constraint failed')
    })

    it('tồn sau biến động có thể âm khi kho cho phép', async () => {
      const product = await createProduct()

      await insertMovement(product, -1000, -1000)
    })

    it('có index (product_id, warehouse_id, created_at) cho thẻ kho', async () => {
      const { results } = await env.DB.prepare(
        `SELECT m.name AS name FROM pragma_index_info('stock_movements_card') m ORDER BY m.seqno`,
      ).all<{ name: string }>()

      expect(results.map((row) => row.name)).toEqual(['product_id', 'warehouse_id', 'created_at'])
    })

    it('thẻ kho tra bằng index, không quét cả bảng', async () => {
      const { results } = await env.DB.prepare(
        `EXPLAIN QUERY PLAN SELECT * FROM stock_movements
         WHERE product_id = ? AND warehouse_id = ? ORDER BY created_at DESC LIMIT 20`,
      )
        .bind('p', 'w')
        .all<{ detail: string }>()

      const plan = results.map((row) => row.detail).join(' ')
      expect(plan).toContain('USING INDEX stock_movements_card')
      expect(plan).not.toContain('SCAN')
    })
  })
})
