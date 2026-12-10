import { ErrorCode, newUuid, type StockLine, type StockReportQuery } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  changeStock,
  createCategory,
  createProduct,
  createStore,
  createWarehouse,
} from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import type { Actor } from '../deps'
import { getStockValue, listLowStock, listReportWarehouses, listStock } from '.'

const { deps } = testDeps()
let admin: Actor
let staff: Actor

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
  staff = (await signIn(deps)).actor
})

/** Cửa hàng riêng cho một test: một kho, cùng nhân viên đang làm việc ở đó. */
async function shop() {
  const storeId = await createStore({ code: `S${newUuid().slice(-8)}`, name: 'Cửa hàng A' })
  const warehouseId = await createWarehouse({ storeId, name: 'Kho A' })
  return { storeId, warehouseId, staff: { ...staff, currentStoreId: storeId } }
}

const put = (productId: string, warehouseId: string, quantity: number) =>
  env.DB.batch([changeStock(productId, warehouseId, quantity)])

const query = (filters: Partial<StockReportQuery> = {}): StockReportQuery => ({ limit: 200, ...filters })

const stockOf = async (filters: Partial<StockReportQuery>, actor = admin) =>
  (await listStock(deps, actor, query(filters))).items

const valueOf = (lines: StockLine[]) =>
  lines.reduce((total, line) => total + ('stockValue' in line ? line.stockValue : 0), 0)

const totalOf = async (filters: Partial<StockReportQuery>) =>
  (await getStockValue(deps, admin, filters)).totalValue

describe('tồn hiện tại theo kho', () => {
  it('R1: mỗi dòng đúng bằng một dòng `stock`; tổng giá trị = tổng số lượng × giá vốn', async () => {
    const { storeId, warehouseId } = await shop()
    const second = await createWarehouse({ storeId, name: 'Kho B' })
    const pen = await createProduct({ name: 'Bút', costPrice: 3400 })
    const rice = await createProduct({ name: 'Gạo', unit: 'kg', costPrice: 18_000 })
    await put(pen, warehouseId, 130_000)
    await put(pen, second, 20_000)
    await put(rice, warehouseId, 1500)

    const lines = await stockOf({ storeId })

    expect(lines.map((line) => [line.productId, line.warehouseId, line.quantity]).sort()).toEqual(
      [
        [pen, warehouseId, 130_000],
        [pen, second, 20_000],
        [rice, warehouseId, 1500],
      ].sort(),
    )
    // 130 × 3.400 + 20 × 3.400 + 1,5 × 18.000
    expect(valueOf(lines)).toBe(537_000)
    expect(await totalOf({ storeId })).toBe(537_000)
  })

  it('R9: tổng bằng cộng các dòng đã làm tròn, gồm cả dòng tồn âm', async () => {
    const { storeId, warehouseId } = await shop()
    const negative = await createWarehouse({ storeId, allowNegativeStock: true })
    const categoryId = await createCategory()
    const first = await createProduct({ categoryId, costPrice: 333 })
    const second = await createProduct({ categoryId, costPrice: 333 })
    const other = await createProduct({ costPrice: 1000 })
    await put(first, warehouseId, 1500)
    await put(second, warehouseId, 1500)
    await put(first, negative, -4500)
    await put(other, warehouseId, 1000)

    // 500 + 500 − 1.499 (và 1.000 của hàng ngoài nhóm).
    expect(await totalOf({ storeId, categoryId })).toBe(-499)
    expect(await totalOf({ storeId })).toBe(501)
    expect(await totalOf({ storeId })).toBe(valueOf(await stockOf({ storeId })))
    expect(await totalOf({ storeId, warehouseId })).toBe(2000)
  })

  it('không còn tồn thì tổng là 0', async () => {
    const { storeId } = await shop()

    expect(await totalOf({ storeId })).toBe(0)
  })

  it.each([
    ['làm tròn half-up', 333, 1500, 500],
    ['dưới nửa đồng thì bỏ', 333, 1000 + 1, 333],
    ['tồn âm cho giá trị âm cùng độ lớn', 333, -1500, -500],
  ])('R9: %s', async (_label, costPrice, quantity, stockValue) => {
    const { storeId } = await shop()
    const warehouseId = await createWarehouse({ storeId, allowNegativeStock: true })
    await put(await createProduct({ costPrice }), warehouseId, quantity)

    expect(await stockOf({ storeId })).toMatchObject([{ costPrice, quantity, stockValue }])
  })

  it('không liệt kê dòng đã hết tồn', async () => {
    const { storeId, warehouseId } = await shop()
    const productId = await createProduct()
    await put(productId, warehouseId, 1000)
    await put(productId, warehouseId, -1000)

    expect(await stockOf({ storeId })).toEqual([])
  })

  it('R10: hàng ngừng kinh doanh còn tồn vẫn có trong báo cáo', async () => {
    const { storeId, warehouseId } = await shop()
    await put(await createProduct({ isActive: false }), warehouseId, 1000)

    expect(await stockOf({ storeId })).toMatchObject([{ isActive: false }])
  })

  it('lọc theo kho và theo nhóm hàng (gồm nhóm con)', async () => {
    const { storeId, warehouseId } = await shop()
    const second = await createWarehouse({ storeId })
    const root = await createCategory({ name: 'Đồ uống' })
    const child = await createCategory({ name: 'Trà', parentId: root })
    const tea = await createProduct({ categoryId: child })
    const other = await createProduct()
    await put(tea, warehouseId, 1000)
    await put(other, second, 1000)

    expect(await stockOf({ storeId, categoryId: root })).toMatchObject([{ productId: tea }])
    expect(await stockOf({ storeId, warehouseId: second })).toMatchObject([{ productId: other }])
  })

  it('Admin không lọc thì thấy mọi kho, kể cả kho tổng', async () => {
    const { warehouseId } = await shop()
    const central = await createWarehouse({ name: 'Kho tổng' })
    const productId = await createProduct()
    await put(productId, warehouseId, 1000)
    await put(productId, central, 2000)

    const mine = (await stockOf({})).filter((line) => line.productId === productId)

    expect(mine.map((line) => [line.warehouseName, line.storeName]).sort()).toEqual([
      ['Kho A', 'Cửa hàng A'],
      ['Kho tổng', null],
    ])
  })

  it('đi hết các trang bằng cursor không lặp, không sót', async () => {
    const { storeId, warehouseId } = await shop()
    const second = await createWarehouse({ storeId })
    const first = await createProduct()
    const last = await createProduct()
    await put(first, warehouseId, 1000)
    await put(first, second, 1000)
    await put(last, warehouseId, 1000)

    const seen: string[] = []
    let cursor: string | undefined
    do {
      const page = await listStock(deps, admin, { limit: 1, storeId, cursor })
      seen.push(...page.items.map((line) => line.id))
      cursor = page.nextCursor ?? undefined
    } while (cursor)

    expect(new Set(seen).size).toBe(3)
    expect(seen).toHaveLength(3)
  })

  it.each(['không phải base64', btoa('["thieu-kho"]')])('cursor hỏng "%s" bị từ chối', async (cursor) => {
    await expect(listStock(deps, admin, query({ cursor }))).rejects.toMatchObject({
      code: ErrorCode.ValidationError,
    })
  })
})

describe('quyền xem tồn kho', () => {
  it('R12: nhân viên không nhận giá vốn và giá trị tồn', async () => {
    const mine = await shop()
    await put(await createProduct({ costPrice: 5000 }), mine.warehouseId, 1000)

    const [line] = await stockOf({}, mine.staff)

    expect(line).toMatchObject({ quantity: 1000 })
    expect(line).not.toHaveProperty('costPrice')
    expect(line).not.toHaveProperty('stockValue')
  })

  it('R12: nhân viên không xem được tổng giá trị tồn', async () => {
    const mine = await shop()

    await expect(getStockValue(deps, mine.staff, {})).rejects.toMatchObject({ code: ErrorCode.Forbidden })
  })

  it('R12: nhân viên chỉ thấy kho của cửa hàng đang làm việc, `storeId` gửi lên bị bỏ qua', async () => {
    const mine = await shop()
    const other = await shop()
    const central = await createWarehouse()
    const productId = await createProduct()
    await put(productId, mine.warehouseId, 1000)
    await put(productId, other.warehouseId, 2000)
    await put(productId, central, 3000)

    const lines = await stockOf({ storeId: other.storeId }, mine.staff)

    expect(lines).toMatchObject([{ warehouseId: mine.warehouseId }])
  })

  it('R12: nhân viên hỏi kho của cửa hàng khác hoặc kho tổng thì không tìm thấy', async () => {
    const mine = await shop()
    const other = await shop()
    const central = await createWarehouse()

    for (const warehouseId of [other.warehouseId, central]) {
      for (const list of [listStock, listLowStock]) {
        await expect(list(deps, mine.staff, query({ warehouseId }))).rejects.toMatchObject({
          code: ErrorCode.NotFound,
        })
      }
    }
  })

  it('R12: nhân viên chưa chọn cửa hàng bị chặn', async () => {
    for (const list of [listStock, listLowStock]) {
      await expect(list(deps, staff, query())).rejects.toMatchObject({ code: ErrorCode.Forbidden })
    }
    await expect(listReportWarehouses(deps, staff)).rejects.toMatchObject({ code: ErrorCode.Forbidden })
  })

  it('R12: ô chọn kho của nhân viên chỉ có kho của cửa hàng; Admin có mọi kho', async () => {
    const mine = await shop()
    const other = await shop()
    const idsFor = async (actor: Actor) => (await listReportWarehouses(deps, actor)).items.map((w) => w.id)

    expect(await idsFor(mine.staff)).toEqual([mine.warehouseId])
    expect(await idsFor(admin)).toEqual(expect.arrayContaining([mine.warehouseId, other.warehouseId]))
  })
})

describe('hàng dưới mức tồn tối thiểu', () => {
  const lowOf = async (filters: Partial<StockReportQuery>, actor = admin) =>
    (await listLowStock(deps, actor, query(filters))).items

  it('so tổng tồn các kho trong phạm vi lọc với mức tối thiểu', async () => {
    const { storeId, warehouseId } = await shop()
    const second = await createWarehouse({ storeId })
    const categoryId = await createCategory()
    const productId = await createProduct({ categoryId, minStock: 5000 })
    await put(productId, warehouseId, 3000)
    await put(productId, second, 2000)

    expect(await lowOf({ storeId, categoryId })).toEqual([])
    expect(await lowOf({ storeId, categoryId, warehouseId })).toMatchObject([
      { id: productId, quantity: 3000, minStock: 5000 },
    ])
  })

  it('gồm cả hàng chưa từng nhập; R10: bỏ hàng ngừng kinh doanh', async () => {
    const { storeId } = await shop()
    const categoryId = await createCategory()
    const never = await createProduct({ categoryId, minStock: 1000 })
    await createProduct({ categoryId, minStock: 1000, isActive: false })

    expect(await lowOf({ storeId, categoryId })).toMatchObject([{ id: never, quantity: 0 }])
  })

  it('R12: nhân viên chỉ tính tồn của cửa hàng đang làm việc', async () => {
    const mine = await shop()
    const other = await shop()
    const categoryId = await createCategory()
    const productId = await createProduct({ categoryId, minStock: 2000, costPrice: 9000 })
    await put(productId, mine.warehouseId, 1000)
    await put(productId, other.warehouseId, 50_000)

    const lines = await lowOf({ categoryId, storeId: other.storeId }, mine.staff)

    expect(lines).toMatchObject([{ id: productId, quantity: 1000 }])
    expect(lines[0]).not.toHaveProperty('costPrice')
  })

  it('đi hết các trang bằng cursor', async () => {
    const { storeId } = await shop()
    const categoryId = await createCategory()
    const ids = [
      await createProduct({ categoryId, minStock: 1 }),
      await createProduct({ categoryId, minStock: 1 }),
    ]

    const first = await listLowStock(deps, admin, { limit: 1, storeId, categoryId })
    const second = await listLowStock(deps, admin, {
      limit: 1,
      storeId,
      categoryId,
      cursor: first.nextCursor ?? undefined,
    })

    expect([...first.items, ...second.items].map((line) => line.id).sort()).toEqual(ids.sort())
    expect(second.nextCursor).toBeNull()
  })
})
