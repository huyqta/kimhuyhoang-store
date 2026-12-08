import { ErrorCode, normalizeVietnamese, type ProductQuery } from '@kimhuyhoang/shared'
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
import { listProducts } from '.'

const { deps } = testDeps()
let admin: Actor
let staff: Actor

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
  staff = (await signIn(deps)).actor
})

const named = (name: string, values: Parameters<typeof createProduct>[0] = {}) =>
  createProduct({ name, nameUnaccent: normalizeVietnamese(name), ...values })

const list = (query: Partial<ProductQuery> = {}, actor = admin) =>
  listProducts(deps, actor, { limit: 50, status: 'active', ...query })

const namesOf = async (query: Partial<ProductQuery> = {}, actor = admin) =>
  (await list(query, actor)).items.map((product) => product.name)

describe('tìm hàng hoá', () => {
  beforeAll(async () => {
    await named('Cà phê rang xay', { code: 'CF-01', barcode: '8935001' })
    await named('Cà rốt', { code: 'RAU01' })
  })

  it.each([
    ['ca phe', ['Cà phê rang xay']],
    ['CÀ PHÊ', ['Cà phê rang xay']],
    ['xay rang', ['Cà phê rang xay']],
    ['ca', ['Cà phê rang xay', 'Cà rốt']],
    ['cf-01', ['Cà phê rang xay']],
    ['8935001', ['Cà phê rang xay']],
    ['rau', ['Cà rốt']],
    ['khong co', []],
  ])('"%s" → %j', async (q, expected) => {
    expect(await namesOf({ q })).toEqual(expected)
  })

  it.each(['"', 'ca" OR "rot', 'NEAR(', '*', '-', 'a AND', '\u0000zz'])(
    'cú pháp FTS5 trong từ khoá "%s" chỉ là chữ, không gây lỗi',
    async (q) => {
      expect(await namesOf({ q })).toEqual([])
    },
  )
})

describe('lọc hàng hoá', () => {
  it('lọc nhóm gồm cả nhóm con', async () => {
    const root = await createCategory({ name: 'Đồ uống' })
    const child = await createCategory({ name: 'Trà', parentId: root })
    await named('Nước suối', { categoryId: root })
    await named('Trà sen', { categoryId: child })

    expect(await namesOf({ categoryId: root })).toEqual(['Nước suối', 'Trà sen'])
    expect(await namesOf({ categoryId: child })).toEqual(['Trà sen'])
    expect(await namesOf({ categoryId: child, q: 'nuoc' })).toEqual([])
  })

  it('R10: lọc theo trạng thái; mặc định không có hàng đã ngừng', async () => {
    const categoryId = await createCategory({ name: 'Trạng thái' })
    await named('Đang bán', { categoryId })
    await named('Đã ngừng', { categoryId, isActive: false })

    expect(await namesOf({ categoryId })).toEqual(['Đang bán'])
    expect(await namesOf({ categoryId, status: 'inactive' })).toEqual(['Đã ngừng'])
    expect(await namesOf({ categoryId, status: 'all' })).toEqual(['Đã ngừng', 'Đang bán'])
  })

  it('R12: sắp hết hàng tính theo cửa hàng đang làm việc với nhân viên, mọi kho với Admin', async () => {
    const categoryId = await createCategory({ name: 'Tồn' })
    const storeId = await createStore()
    const own = await createWarehouse({ storeId })
    const ownBack = await createWarehouse({ storeId })
    const shared = await createWarehouse()
    const atStore = await named('A đủ ở cửa hàng', { categoryId, minStock: 5000 })
    const elsewhere = await named('B hàng ở kho tổng', { categoryId, minStock: 5000 })
    await named('C chưa nhập', { categoryId, minStock: 1000 })
    await named('D không đặt mức', { categoryId })
    const exact = await named('E vừa đủ mức', { categoryId, minStock: 2000 })
    await changeStock(atStore, own, 3000).run()
    await changeStock(atStore, ownBack, 3000).run()
    await changeStock(elsewhere, shared, 9000).run()
    await changeStock(exact, own, 2000).run()

    const low = { categoryId, lowStock: 'true' as const }

    expect(await namesOf(low, { ...staff, currentStoreId: storeId })).toEqual([
      'B hàng ở kho tổng',
      'C chưa nhập',
    ])
    expect(await namesOf(low)).toEqual(['C chưa nhập'])
    await expect(list(low, staff)).rejects.toThrow(
      expect.objectContaining({ code: ErrorCode.Forbidden }) as Error,
    )
  })

  it('R12: danh sách của nhân viên không có giá vốn', async () => {
    await named('Có giá vốn', { costPrice: 7 })

    const forStaff = await list({}, staff)
    const forAdmin = await list()

    expect(forStaff.items.length).toBeGreaterThan(0)
    expect(forStaff.items.every((product) => !('costPrice' in product))).toBe(true)
    expect(forAdmin.items.every((product) => 'costPrice' in product)).toBe(true)
  })
})

describe('phân trang', () => {
  it.each([
    ['không lọc', {}],
    ['đang tìm', { q: 'trang' }],
  ])('%s: đi hết các trang theo tên, không lặp, không sót tên trùng nhau', async (label, query) => {
    const categoryId = await createCategory({ name: `Trang ${label}` })
    for (const name of ['Trang C', 'Trang A', 'Trang B', 'Trang B']) await named(name, { categoryId })

    const names: string[] = []
    const ids = new Set<string>()
    let cursor: string | null = null
    do {
      const page = await list({ ...query, categoryId, limit: 2, ...(cursor && { cursor }) })
      for (const product of page.items) {
        names.push(product.name)
        ids.add(product.id)
      }
      cursor = page.nextCursor
    } while (cursor)

    expect(names).toEqual(['Trang A', 'Trang B', 'Trang B', 'Trang C'])
    expect(ids.size).toBe(4)
  })

  it('cursor hỏng hoặc trỏ tới hàng đã xoá → VALIDATION_ERROR', async () => {
    const invalid = expect.objectContaining({ code: ErrorCode.ValidationError }) as Error

    await expect(list({ cursor: 'hong' })).rejects.toThrow(invalid)
    await expect(list({ cursor: btoa('["khong-co"]') })).rejects.toThrow(invalid)
  })
})
