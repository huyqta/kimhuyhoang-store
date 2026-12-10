import { DomainError, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { and, eq, sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { runBatch, runBatchOnce } from '../../db/batch'
import { docCounters } from '../../db/schema/documents'
import { inventoryDocItems, inventoryDocs, stockMovements } from '../../db/schema/inventory'
import { stock } from '../../db/schema/stock'
import { stores } from '../../db/schema/stores'
import { createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createUser } from '../../../test/factories/users'
import { buildDocNumber } from '../doc-numbers'
import { buildStockMovements, type StockLine } from './index'

const NOW = 1_800_000_000_000

async function setup(allowNegativeStock = false) {
  return {
    storeId: await createStore({ code: `S${newUuid().slice(-8)}` }),
    warehouseId: await createWarehouse({ allowNegativeStock }),
    productId: await createProduct(),
    userId: (await createUser()).id,
  }
}

const moveStock = (
  lines: StockLine[],
  userId: string,
  refId = newUuid(),
  refType: 'INVOICE' | 'INVENTORY_DOC' = 'INVENTORY_DOC',
) => buildStockMovements(db, { lines, refType, refId, createdBy: userId, now: NOW, newId: () => newUuid() })

const stockOf = async (productId: string, warehouseId: string) =>
  (
    await db
      .select({ quantity: stock.quantity })
      .from(stock)
      .where(and(eq(stock.productId, productId), eq(stock.warehouseId, warehouseId)))
  )[0]?.quantity

const ledgerSum = async (productId: string, warehouseId: string) =>
  (
    await db
      .select({ total: sql<number>`COALESCE(SUM(${stockMovements.quantityChange}), 0)` })
      .from(stockMovements)
      .where(and(eq(stockMovements.productId, productId), eq(stockMovements.warehouseId, warehouseId)))
  )[0]?.total

const ledgerOf = (productId: string, warehouseId: string) =>
  db
    .select({ change: stockMovements.quantityChange, after: stockMovements.quantityAfter })
    .from(stockMovements)
    .where(and(eq(stockMovements.productId, productId), eq(stockMovements.warehouseId, warehouseId)))
    .orderBy(sql`rowid`)

describe('buildStockMovements', () => {
  it('R1: tạo dòng tồn khi chưa có, ghi sổ kèm tồn sau biến động', async () => {
    const { productId, warehouseId, userId } = await setup()

    await runBatch(db, moveStock([{ productId, warehouseId, quantityChange: 5000 }], userId))

    expect(await stockOf(productId, warehouseId)).toBe(5000)
    expect(await ledgerOf(productId, warehouseId)).toEqual([{ change: 5000, after: 5000 }])
  })

  it('R1: tồn trong stock luôn bằng tổng quantity_change trong sổ', async () => {
    const { productId, warehouseId, userId } = await setup(true)

    for (const change of [10_000, -3000, 2500, -9500, 1000]) {
      await runBatch(db, moveStock([{ productId, warehouseId, quantityChange: change }], userId))
      expect(await stockOf(productId, warehouseId)).toBe(await ledgerSum(productId, warehouseId))
    }

    expect((await ledgerOf(productId, warehouseId)).map((row) => row.after)).toEqual([
      10_000, 7000, 9500, 0, 1000,
    ])
  })

  it('R1: nhiều dòng, nhiều kho trong một batch; cùng hàng xuất hiện hai lần vẫn đúng tồn sau', async () => {
    const { productId, warehouseId, userId } = await setup()
    const otherWarehouse = await createWarehouse()
    const otherProduct = await createProduct()
    await runBatch(db, moveStock([{ productId, warehouseId, quantityChange: 8000 }], userId))

    await runBatch(
      db,
      moveStock(
        [
          { productId, warehouseId, quantityChange: -3000 },
          { productId, warehouseId: otherWarehouse, quantityChange: 3000 },
          { productId: otherProduct, warehouseId, quantityChange: 1000 },
          { productId, warehouseId, quantityChange: -1000 },
        ],
        userId,
      ),
    )

    expect(await stockOf(productId, warehouseId)).toBe(4000)
    expect(await stockOf(productId, otherWarehouse)).toBe(3000)
    expect(await stockOf(otherProduct, warehouseId)).toBe(1000)
    expect((await ledgerOf(productId, warehouseId)).map((row) => row.after)).toEqual([8000, 5000, 4000])
    expect(await ledgerSum(productId, warehouseId)).toBe(4000)
  })

  it('R1: sổ ghi loại và mã chứng từ, người tạo, thời điểm', async () => {
    const { productId, warehouseId, userId } = await setup()
    const refId = newUuid()

    await runBatch(
      db,
      moveStock([{ productId, warehouseId, quantityChange: 1000 }], userId, refId, 'INVOICE'),
    )

    const [row] = await db.select().from(stockMovements).where(eq(stockMovements.refId, refId))
    expect(row).toMatchObject({
      refType: 'INVOICE',
      createdBy: userId,
      createdAt: NOW,
      productId,
      warehouseId,
    })
  })

  it('R3: xuất vượt tồn thì ném INSUFFICIENT_STOCK và không ghi gì (R2)', async () => {
    const { productId, warehouseId, userId } = await setup()
    const otherProduct = await createProduct()
    await runBatch(db, moveStock([{ productId, warehouseId, quantityChange: 2000 }], userId))

    const failing = runBatch(
      db,
      moveStock(
        [
          { productId: otherProduct, warehouseId, quantityChange: 1000 },
          { productId, warehouseId, quantityChange: -2001 },
        ],
        userId,
      ),
    )

    await expect(failing).rejects.toMatchObject({
      constructor: DomainError,
      code: ErrorCode.InsufficientStock,
    })
    expect(await stockOf(productId, warehouseId)).toBe(2000)
    expect(await stockOf(otherProduct, warehouseId)).toBeUndefined()
    expect(await ledgerOf(otherProduct, warehouseId)).toEqual([])
  })

  it('R3: cùng một hàng trên nhiều dòng bị tính cộng dồn', async () => {
    const { productId, warehouseId, userId } = await setup()
    await runBatch(db, moveStock([{ productId, warehouseId, quantityChange: 3000 }], userId))
    const line = { productId, warehouseId, quantityChange: -2000 }

    await expect(runBatch(db, moveStock([line, line], userId))).rejects.toMatchObject({
      code: ErrorCode.InsufficientStock,
    })
    expect(await stockOf(productId, warehouseId)).toBe(3000)
    expect(await ledgerOf(productId, warehouseId)).toHaveLength(1)
  })

  it('R3: xuất khi chưa có dòng tồn thì ném INSUFFICIENT_STOCK', async () => {
    const { productId, warehouseId, userId } = await setup()

    await expect(
      runBatch(db, moveStock([{ productId, warehouseId, quantityChange: -1000 }], userId)),
    ).rejects.toMatchObject({ code: ErrorCode.InsufficientStock })
    expect(await stockOf(productId, warehouseId)).toBeUndefined()
  })

  it('R3: kho cho phép tồn âm thì xuất được và sổ ghi tồn sau âm', async () => {
    const { productId, warehouseId, userId } = await setup(true)

    await runBatch(db, moveStock([{ productId, warehouseId, quantityChange: -1500 }], userId))

    expect(await ledgerOf(productId, warehouseId)).toEqual([{ change: -1500, after: -1500 }])
  })

  it('ADR 0001: số câu lệnh không tăng theo số dòng; 100 dòng vẫn ghi đủ', async () => {
    const { warehouseId, userId } = await setup()
    const productIds = await Promise.all(Array.from({ length: 100 }, () => createProduct()))

    const statements = moveStock(
      productIds.map((productId) => ({ productId, warehouseId, quantityChange: 1000 })),
      userId,
    )
    await runBatch(db, statements)

    expect(statements).toHaveLength(2)
    expect(await db.select().from(stock).where(eq(stock.warehouseId, warehouseId))).toHaveLength(100)
    expect(
      await db.select().from(stockMovements).where(eq(stockMovements.warehouseId, warehouseId)),
    ).toHaveLength(100)
  })

  it('R9: từ chối số lượng không phải số nguyên khác 0, hoặc danh sách rỗng', async () => {
    const { productId, warehouseId, userId } = await setup()

    for (const quantityChange of [0, 1.5, Number.NaN]) {
      expect(() => moveStock([{ productId, warehouseId, quantityChange }], userId)).toThrow(DomainError)
    }
    expect(() => moveStock([], userId)).toThrow(DomainError)
  })
})

describe('runBatchOnce', () => {
  async function saveImport(ctx: Awaited<ReturnType<typeof setup>>, id: string, quantity: number) {
    const { storeId, warehouseId, productId, userId } = ctx
    const { increment, docNo } = buildDocNumber(db, storeId, 'PN')
    return runBatchOnce(
      db,
      [
        increment,
        db.insert(inventoryDocs).values({
          id,
          docNo,
          storeId,
          type: 'IMPORT',
          warehouseId,
          // Dòng hàng chỉ thêm được vào phiếu nháp (R5); các test này kiểm tra R13, không kiểm tra trạng thái.
          status: 'DRAFT',
          createdBy: userId,
          createdAt: NOW,
        }),
        db
          .insert(inventoryDocItems)
          .values({ id: newUuid(), docId: id, productId, quantity: Math.abs(quantity) }),
        ...moveStock([{ productId, warehouseId, quantityChange: quantity }], userId, id),
      ],
      {
        idTable: inventoryDocs,
        // R12: chỉ trả chứng từ của đúng cửa hàng đang làm việc.
        load: async () =>
          (
            await db
              .select()
              .from(inventoryDocs)
              .where(and(eq(inventoryDocs.id, id), eq(inventoryDocs.storeId, storeId)))
          )[0],
      },
    )
  }

  it('R13: gửi lại cùng chứng từ hai lần chỉ ghi một lần, lần hai trả về bản đã lưu', async () => {
    const ctx = await setup()
    const id = newUuid()

    const first = await saveImport(ctx, id, 4000)
    const second = await saveImport(ctx, id, 4000)

    expect(first.replayed).toBe(false)
    expect(second.replayed).toBe(true)
    expect(second.replayed && second.existing).toMatchObject({
      id,
      docNo: `PN-${await storeCode(ctx.storeId)}-000001`,
    })
    expect(await stockOf(ctx.productId, ctx.warehouseId)).toBe(4000)
    expect(await ledgerOf(ctx.productId, ctx.warehouseId)).toHaveLength(1)
    expect(await db.select().from(inventoryDocItems).where(eq(inventoryDocItems.docId, id))).toHaveLength(1)
  })

  it('R13, R8: lần gửi trùng không làm mất số chứng từ', async () => {
    const ctx = await setup()
    const id = newUuid()
    await saveImport(ctx, id, 1000)
    await saveImport(ctx, id, 1000)

    await saveImport(ctx, newUuid(), 1000)

    const [counter] = await db.select().from(docCounters).where(eq(docCounters.storeId, ctx.storeId))
    expect(counter?.lastNo).toBe(2)
  })

  it('R13: lỗi khác (vượt tồn) vẫn được ném ra, không bị nuốt thành gửi lại', async () => {
    const ctx = await setup()

    await expect(saveImport(ctx, newUuid(), -1000)).rejects.toMatchObject({
      code: ErrorCode.InsufficientStock,
    })
  })

  it('R13, R12: trùng ID nhưng chứng từ thuộc cửa hàng khác thì ném lỗi gốc, không lộ chứng từ', async () => {
    const owner = await setup()
    const stranger = await setup()
    const id = newUuid()
    await saveImport(owner, id, 1000)

    await expect(saveImport(stranger, id, 1000)).rejects.toThrow('UNIQUE constraint failed')
  })
})

async function storeCode(storeId: string): Promise<string> {
  return (await db.select({ code: stores.code }).from(stores).where(eq(stores.id, storeId)))[0]?.code ?? ''
}
