import { type CreateProductInput, ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { changeStock, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { products, storePrices } from '../../db/schema/catalog'
import { auditLogs } from '../../db/schema/documents'
import type { Actor } from '../deps'
import {
  activateProduct,
  createProduct,
  deactivateProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from '.'

const { deps, clock } = testDeps()
let admin: Actor
let staff: Actor

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
  staff = (await signIn(deps)).actor
})

const input = (values: Partial<CreateProductInput> = {}): CreateProductInput => ({
  code: '',
  barcode: '',
  name: 'Hàng thử',
  categoryId: null,
  unit: 'cái',
  salePrice: 5000,
  costPrice: 3000,
  minStock: 0,
  note: '',
  ...values,
})

const create = (values: Partial<CreateProductInput> = {}) => createProduct(deps, admin, input(values))
const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error
const rowOf = (id: string) => db.select().from(products).where(eq(products.id, id)).get()
const auditOf = async (id: string) =>
  (await db.select().from(auditLogs).where(eq(auditLogs.entityId, id))).map((row) => row.action)

describe('tạo hàng hoá', () => {
  it('lưu đủ thông tin, tên bỏ dấu và audit', async () => {
    const product = await create({ code: 'CF01', name: 'Cà phê Đắk Lắk', barcode: '8930001', note: 'x' })

    expect(product).toMatchObject({ code: 'CF01', barcode: '8930001', costPrice: 3000, isActive: true })
    expect(await rowOf(product.id)).toMatchObject({ nameUnaccent: 'ca phe dak lak', createdAt: clock.now })
    expect(await auditOf(product.id)).toEqual(['product.create'])
  })

  it('mã để trống thì sinh tiếp số lớn nhất, kể cả mã SP có từ trước; bỏ qua mã khác dạng', async () => {
    await create({ code: 'SP000500' })
    await create({ code: 'SP9X' })
    await create({ code: 'SPA' })

    expect((await create()).code).toBe('SP000501')
    expect((await create()).code).toBe('SP000502')

    // Số lớn nhất được phép gõ tay: mã tự sinh vẫn đi tiếp, không kẹt.
    await create({ code: 'SP999999999' })
    expect((await create()).code).toBe('SP1000000000')
    expect((await create()).code).toBe('SP1000000001')
  })

  it.each([
    ['xoá hàng', (id: string) => deleteProduct(deps, admin, id)],
    ['đổi sang mã khác', (id: string) => updateProduct(deps, admin, id, { code: `DOI-${id.slice(-12)}` })],
  ])('R4: %s đang giữ mã lớn nhất thì mã đó không được cấp lại', async (_, release) => {
    const released = await create()
    await release(released.id)

    const next = await create()

    expect(Number(next.code.slice(2))).toBe(Number(released.code.slice(2)) + 1)
  })

  it('R4: hàng có mã SP sửa được thông tin, nhưng không đổi được sang mã SP khác', async () => {
    const { id, code } = await create()

    await expect(updateProduct(deps, admin, id, { code, name: 'Tên mới' })).resolves.toMatchObject({ code })
    await expect(updateProduct(deps, admin, id, { code: 'SP999999999' })).rejects.toThrow(
      failsWith(ErrorCode.ReservedProductCode),
    )
    expect(await rowOf(id)).toMatchObject({ code, name: 'Tên mới' })
  })

  it('R4: hai request cùng lúc nhận hai mã tự sinh khác nhau', async () => {
    const [first, second] = await Promise.all([create(), create()])

    expect(first.code).not.toBe(second.code)
  })

  it('nhiều hàng không có mã vạch vẫn tạo được', async () => {
    await expect(create()).resolves.toMatchObject({ barcode: '' })
    await expect(create()).resolves.toMatchObject({ barcode: '' })
  })

  it('R4: trùng mã hoặc mã vạch thì từ chối và không để lại audit', async () => {
    await create({ code: 'TRUNG', barcode: '111' })
    const before = (await db.select().from(auditLogs)).length

    await expect(create({ code: 'TRUNG' })).rejects.toThrow(failsWith(ErrorCode.DuplicateProductCode))
    await expect(create({ barcode: '111' })).rejects.toThrow(failsWith(ErrorCode.DuplicateBarcode))

    expect(await db.select().from(auditLogs)).toHaveLength(before)
  })

  it('nhóm hàng không tồn tại → NOT_FOUND', async () => {
    await expect(create({ categoryId: 'khong-co' })).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })
})

describe('sửa hàng hoá', () => {
  it('đổi tên thì cập nhật name_unaccent, updated_at và chỉ mục tìm kiếm', async () => {
    const { id } = await create({ name: 'Trà xanh' })
    clock.now += 1000

    await updateProduct(deps, admin, id, { name: 'Sữa đậu nành' })

    expect(await rowOf(id)).toMatchObject({ nameUnaccent: 'sua dau nanh', updatedAt: clock.now })
    const found = await listProducts(deps, admin, { limit: 10, status: 'all', q: 'dau nanh' })
    expect(found.items.map((product) => product.id)).toEqual([id])
    expect(await auditOf(id)).toEqual(['product.create', 'product.update'])
  })

  it('R6: sửa không đụng giá vốn; mã vạch rỗng là bỏ mã vạch', async () => {
    const { id } = await create({ barcode: '222' })

    const updated = await updateProduct(deps, admin, id, { barcode: '', salePrice: 9000 })

    expect(updated).toMatchObject({ barcode: '', salePrice: 9000, costPrice: 3000 })
    expect((await rowOf(id))?.barcode).toBeNull()
  })

  it('trùng mã, trùng mã vạch, không tồn tại', async () => {
    await create({ code: 'A1', barcode: '333' })
    const { id } = await create()

    await expect(updateProduct(deps, admin, id, { code: 'A1' })).rejects.toThrow(
      failsWith(ErrorCode.DuplicateProductCode),
    )
    await expect(updateProduct(deps, admin, id, { barcode: '333' })).rejects.toThrow(
      failsWith(ErrorCode.DuplicateBarcode),
    )
    await expect(updateProduct(deps, admin, 'khong-co', { unit: 'x' })).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
    expect(await auditOf('khong-co')).toEqual([])
  })
})

describe('xoá, ngừng kinh doanh', () => {
  it('xoá được hàng chưa có giao dịch, kể cả đã đặt giá riêng', async () => {
    const { id } = await create()
    const storeId = await createStore()
    await db.insert(storePrices).values({ storeId, productId: id, salePrice: 1, updatedAt: 0 })

    await deleteProduct(deps, admin, id)

    expect(await rowOf(id)).toBeUndefined()
    expect(await auditOf(id)).toEqual(['product.create', 'product.delete'])
  })

  it('R10: hàng đã có tồn thì không xoá được, mọi thứ giữ nguyên', async () => {
    const { id } = await create()
    const storeId = await createStore()
    await db.insert(storePrices).values({ storeId, productId: id, salePrice: 1, updatedAt: 0 })
    // Tồn về 0 vẫn là đã có giao dịch.
    await changeStock(id, await createWarehouse(), 0).run()

    await expect(deleteProduct(deps, admin, id)).rejects.toThrow(failsWith(ErrorCode.ProductInUse))

    expect(await rowOf(id)).toBeDefined()
    expect(await db.select().from(storePrices).where(eq(storePrices.productId, id))).toHaveLength(1)
    expect(await auditOf(id)).toEqual(['product.create'])
  })

  it('R10: hàng ngừng kinh doanh vẫn tra được, và mở lại được', async () => {
    const { id } = await create()

    await deactivateProduct(deps, admin, id)
    expect(await getProduct(deps, staff, id)).toMatchObject({ isActive: false })

    await activateProduct(deps, admin, id)
    expect(await getProduct(deps, staff, id)).toMatchObject({ isActive: true })
    expect(await auditOf(id)).toEqual(['product.create', 'product.deactivate', 'product.activate'])
  })

  it.each([
    ['xoá', deleteProduct],
    ['ngừng', deactivateProduct],
    ['mở lại', activateProduct],
  ])('%s hàng không tồn tại → NOT_FOUND', async (_label, action) => {
    await expect(action(deps, admin, 'khong-co')).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })
})

describe('xem một mặt hàng', () => {
  it('R12: nhân viên không nhận giá vốn, Admin có', async () => {
    const { id } = await create()

    expect(await getProduct(deps, staff, id)).not.toHaveProperty('costPrice')
    expect(await getProduct(deps, admin, id)).toHaveProperty('costPrice', 3000)
  })

  it('không tồn tại → NOT_FOUND', async () => {
    await expect(getProduct(deps, admin, 'khong-co')).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })
})
