import { ErrorCode, type ImportDocContent, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { products } from '../../db/schema/catalog'
import { createProduct, createStore, createWarehouse, db, quantityOf } from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { cancelInventoryDoc, createImportDoc, getImportDoc, updateImportDoc } from './index'

const { deps } = testDeps()

let warehouseId: string
let storeId: string
let admin: Actor

beforeEach(async () => {
  storeId = await createStore({ code: `S${newUuid().slice(-8)}` })
  warehouseId = await createWarehouse({ storeId })
  const user = await createUser({ role: 'ADMIN' })
  admin = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: 'ADMIN',
    sessionId: '',
    currentStoreId: storeId,
  }
})

const content = (productIds: string[], overrides: Partial<ImportDocContent> = {}): ImportDocContent => ({
  warehouseId,
  reason: 'OPENING_STOCK',
  supplierName: '',
  note: '',
  items: productIds.map((productId) => ({ productId, quantity: 10_000, unitPrice: 1000 })),
  status: 'DONE',
  ...overrides,
})

const save = (input: ImportDocContent, id = newUuid()) => createImportDoc(deps, admin, { ...input, id })

const costOf = async (productId: string) =>
  (await db.select({ cost: products.costPrice }).from(products).where(eq(products.id, productId)))[0]?.cost

const refused = { code: ErrorCode.OpeningStockExists }

describe('F3: tồn đầu kỳ chỉ khai một lần cho mỗi (hàng, kho)', () => {
  it('R2: khai lần hai bị từ chối cả phiếu, tồn và giá vốn không đổi (R6)', async () => {
    const declared = await createProduct({ code: `A${newUuid().slice(-8)}` })
    const fresh = await createProduct()
    const { doc } = await save(content([declared]))
    const again = content([fresh, declared], {
      items: [
        { productId: fresh, quantity: 5000, unitPrice: 9000 },
        { productId: declared, quantity: 5000, unitPrice: 9000 },
      ],
    })

    const [row] = await db.select({ code: products.code }).from(products).where(eq(products.id, declared))
    await expect(save(again)).rejects.toMatchObject({
      ...refused,
      message: expect.stringContaining(`${String(row?.code)} (${doc.docNo})`) as string,
    })

    expect(await quantityOf(declared, warehouseId)).toBe(10_000)
    expect(await costOf(declared)).toBe(1000)
    expect(await quantityOf(fresh, warehouseId)).toBeUndefined()
  })

  it('R4: hai request cùng khai một hàng thì chỉ một thành công', async () => {
    const productId = await createProduct()

    const results = await Promise.allSettled([save(content([productId])), save(content([productId]))])

    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject(refused)
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })

  it('R13: gửi lại cùng ID vẫn trả phiếu đã lưu', async () => {
    const productId = await createProduct()
    const id = newUuid()
    const first = await save(content([productId]), id)

    const second = await save(content([productId]), id)

    expect(second).toMatchObject({ replayed: true, doc: { docNo: first.doc.docNo } })
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })

  it('R5: huỷ phiếu rồi thì khai lại được', async () => {
    const productId = await createProduct()
    const { doc } = await save(content([productId]))
    await cancelInventoryDoc(deps, admin, doc.id, { reason: 'Nhập nhầm' })

    await save(content([productId]))

    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })

  it('F3: kho khác vẫn khai được cùng hàng', async () => {
    const productId = await createProduct()
    const other = await createWarehouse({ storeId })
    await save(content([productId]))

    await save(content([productId], { warehouseId: other }))

    expect(await quantityOf(productId, other)).toBe(10_000)
  })

  it('F3: phiếu lý do khác không bị chặn và không tính là đã khai', async () => {
    const productId = await createProduct()
    await save(content([productId], { reason: 'PURCHASE' }))

    await save(content([productId]))
    await save(content([productId], { reason: 'PURCHASE' }))

    expect(await quantityOf(productId, warehouseId)).toBe(30_000)
  })

  it('F3: phiếu nháp không giữ chỗ, nhưng hoàn thành sau phiếu khác thì bị từ chối và vẫn là nháp', async () => {
    const productId = await createProduct()
    const draft = await save(content([productId], { status: 'DRAFT' }))
    await save(content([productId]))

    await expect(updateImportDoc(deps, admin, draft.doc.id, content([productId]))).rejects.toMatchObject(
      refused,
    )

    expect((await getImportDoc(deps, admin, draft.doc.id)).status).toBe('DRAFT')
    expect(await quantityOf(productId, warehouseId)).toBe(10_000)
  })
})
