import {
  type CreateInvoiceInput,
  ErrorCode,
  InvoiceListQuery,
  newUuid,
  type SalesReportQuery,
  TOP_PRODUCTS_LIMIT,
  vnDayRange,
} from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createUser, testDeps } from '../../../test/factories/users'
import { products } from '../../db/schema/catalog'
import type { Actor } from '../deps'
import { cancelInvoice, cancelSaleReturn, createInvoice, createSaleReturn, listInvoices } from '../sales'
import { getSalesReport, listTopProducts } from '.'

const { deps, clock } = testDeps()
const PERIOD = { from: '2026-03-01', to: '2026-04-30' }

let storeId: string
let productId: string
let admin: Actor

async function stockedStore(name = 'Cửa hàng thử', stocked: string[] = [productId]) {
  const id = await createStore({ code: `S${newUuid().slice(-8)}`, name })
  const warehouse = await createWarehouse({ storeId: id, isDefaultForStore: true })
  for (const product of stocked) await changeStock(product, warehouse, 1_000_000).run()
  return id
}

/** Đặt đồng hồ tới 12 giờ trưa (hoặc lệch `offsetMs` từ 00:00) của một ngày giờ Việt Nam. */
const at = (date: string, offsetMs = 12 * 3_600_000) => {
  clock.now = vnDayRange(date).start + offsetMs
}

beforeEach(async () => {
  at('2026-03-05')
  productId = await createProduct({ costPrice: 3000 })
  storeId = await stockedStore()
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

type Item = CreateInvoiceInput['items'][number]

/** Hoá đơn khách lẻ trả đủ. */
async function invoice(items: Item[], { discount = 0, store = storeId } = {}) {
  clock.now += 1
  const total = items.reduce(
    (sum, item) => sum + Math.round((item.unitPrice * item.quantity) / 1000) - item.discount,
    -discount,
  )
  const created = await createInvoice(
    deps,
    { ...admin, currentStoreId: store },
    { id: newUuid(clock.now), customerId: null, items, discount, paidCash: total, paidTransfer: 0 },
  )
  return created.invoice
}

/** Bán `count` món giá 10.000đ (giá vốn 3.000đ). */
const sell = (count: number, store = storeId) =>
  invoice([{ productId, quantity: count * 1000, unitPrice: 10_000, discount: 0 }], { store })

async function giveBack(invoiceId: string, quantity: number, product = productId) {
  clock.now += 1
  const { saleReturn } = await createSaleReturn(deps, admin, invoiceId, {
    id: newUuid(clock.now),
    items: [{ productId: product, quantity }],
    refundMethod: 'CASH',
  })
  return saleReturn
}

const report = (query: Partial<SalesReportQuery> = {}) =>
  getSalesReport(deps, admin, { ...PERIOD, storeId, groupBy: 'day', ...query })

const top = async () => (await listTopProducts(deps, admin, { ...PERIOD, storeId })).items

const figures = (invoiceCount: number, salesTotal: number, returnTotal: number, cost: number) => ({
  invoiceCount,
  salesTotal,
  returnTotal,
  revenue: salesTotal - returnTotal,
  cost,
  grossProfit: salesTotal - returnTotal - cost,
})

describe('báo cáo bán hàng và lãi gộp', () => {
  it('chưa bán gì thì không có dòng nào và tổng bằng 0', async () => {
    expect(await report()).toEqual({ items: [], totals: figures(0, 0, 0, 0) })
  })

  it('theo ngày: doanh thu, giá vốn, lãi gộp từng ngày và dòng tổng', async () => {
    await sell(2)
    await sell(1)
    at('2026-04-02')
    await sell(5)

    expect(await report()).toEqual({
      items: [
        { key: '2026-03-05', storeName: null, ...figures(2, 30_000, 0, 9000) },
        { key: '2026-04-02', storeName: null, ...figures(1, 50_000, 0, 15_000) },
      ],
      totals: figures(3, 80_000, 0, 24_000),
    })
  })

  it('theo tháng: gộp các ngày cùng tháng', async () => {
    await sell(1)
    at('2026-03-20')
    await sell(2)
    at('2026-04-02')
    await sell(3)

    expect((await report({ groupBy: 'month' })).items).toEqual([
      { key: '2026-03', storeName: null, ...figures(2, 30_000, 0, 9000) },
      { key: '2026-04', storeName: null, ...figures(1, 30_000, 0, 9000) },
    ])
  })

  it('theo cửa hàng: mỗi cửa hàng một dòng; lọc một cửa hàng chỉ còn số của nó', async () => {
    const other = await stockedStore('AAA Chi nhánh')
    await sell(1)
    await sell(4, other)

    const { items } = await report({ groupBy: 'store', storeId: undefined })

    // Các test dùng chung database nên chỉ xét cửa hàng của test này.
    expect(items.filter((row) => [storeId, other].includes(row.key))).toEqual([
      { key: other, storeName: 'AAA Chi nhánh', ...figures(1, 40_000, 0, 12_000) },
      { key: storeId, storeName: 'Cửa hàng thử', ...figures(1, 10_000, 0, 3000) },
    ])
    expect((await report({ storeId: other })).totals).toEqual(figures(1, 40_000, 0, 12_000))
  })

  it('kỳ và ngày tính theo giờ Việt Nam, tính cả hai đầu', async () => {
    at('2026-03-01', -1000)
    await sell(1)
    at('2026-03-01', 0)
    await sell(2)
    at('2026-05-01', -1000)
    await sell(3)
    at('2026-05-01', 0)
    await sell(4)

    expect((await report()).items.map((row) => [row.key, row.salesTotal])).toEqual([
      ['2026-03-01', 20_000],
      ['2026-04-30', 30_000],
    ])
  })

  it('R5: hoá đơn đã huỷ không được tính', async () => {
    const cancelled = await sell(2)
    await sell(1)
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Nhập sai' })

    expect((await report()).totals).toEqual(figures(1, 10_000, 0, 3000))
  })

  it('phiếu trả trừ doanh thu và giá vốn vào ngày lập phiếu, có thể làm một ngày bị âm', async () => {
    const sale = await sell(3)
    at('2026-03-09')
    await giveBack(sale.id, 1000)

    expect(await report()).toEqual({
      items: [
        { key: '2026-03-05', storeName: null, ...figures(1, 30_000, 0, 9000) },
        { key: '2026-03-09', storeName: null, ...figures(0, 0, 10_000, -3000) },
      ],
      totals: figures(1, 30_000, 10_000, 6000),
    })
  })

  it('R5: phiếu trả đã huỷ không được trừ', async () => {
    const saleReturn = await giveBack((await sell(3)).id, 1000)
    await cancelSaleReturn(deps, admin, saleReturn.id, { reason: 'Nhập sai' })

    expect((await report()).totals).toEqual(figures(1, 30_000, 0, 9000))
  })

  it('doanh thu đã trừ giảm giá cả đơn', async () => {
    await invoice([{ productId, quantity: 2000, unitPrice: 10_000, discount: 1000 }], { discount: 4000 })

    expect((await report()).totals).toEqual(figures(1, 15_000, 0, 6000))
  })

  it('R6: dùng giá vốn lưu trên hoá đơn, không dùng giá vốn hiện tại', async () => {
    const sale = await sell(2)
    await db.update(products).set({ costPrice: 9999 }).where(eq(products.id, productId))
    await giveBack(sale.id, 1000)

    expect((await report()).totals.cost).toBe(3000)
  })

  it('R9: giá vốn hàng cân lẻ làm tròn half-up về đồng ở từng dòng', async () => {
    await db.update(products).set({ costPrice: 3001 }).where(eq(products.id, productId))
    // 3001 × 0,5 = 1500,5 → 1501 mỗi dòng.
    await invoice([{ productId, quantity: 500, unitPrice: 10_000, discount: 0 }])
    await invoice([{ productId, quantity: 500, unitPrice: 10_000, discount: 0 }])

    expect((await report()).totals.cost).toBe(3002)
  })

  it('khớp với lịch sử bán hàng lọc cùng kỳ, trạng thái hoàn thành', async () => {
    await sell(3)
    const cancelled = await sell(4)
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Nhập sai' })
    at('2026-04-02')
    await sell(2)
    at('2026-05-02')
    await sell(9)

    const history = await listInvoices(deps, admin, InvoiceListQuery.parse({ ...PERIOD, status: 'DONE' }))

    expect((await report()).totals).toMatchObject({
      invoiceCount: history.total,
      salesTotal: history.items.reduce((total, row) => total + row.total, 0),
    })
  })

  it('R12: nhân viên không xem được', async () => {
    const staff: Actor = { ...admin, role: 'USER' }
    const forbidden = { code: ErrorCode.Forbidden }

    await expect(getSalesReport(deps, staff, { ...PERIOD, groupBy: 'day' })).rejects.toMatchObject(forbidden)
    await expect(listTopProducts(deps, staff, PERIOD)).rejects.toMatchObject(forbidden)
  })
})

describe('hàng bán chạy', () => {
  /** Cửa hàng mới có sẵn tồn cho các hàng cần bán. */
  const storeWith = async (...ids: string[]) => {
    storeId = await stockedStore('Cửa hàng bán chạy', ids)
    admin = { ...admin, currentStoreId: storeId }
  }

  const line = (id: string, count: number, unitPrice: number): Item => ({
    productId: id,
    quantity: count * 1000,
    unitPrice,
    discount: 0,
  })

  it('xếp theo tiền hàng, không theo số lượng', async () => {
    const cheap = await createProduct({ name: 'Rẻ' })
    const dear = await createProduct({ name: 'Đắt' })
    await storeWith(cheap, dear)
    await invoice([line(cheap, 10, 1000), line(dear, 1, 50_000)])
    await invoice([line(cheap, 5, 1000)])

    expect(await top()).toMatchObject([
      { id: dear, name: 'Đắt', quantity: 1000, amount: 50_000 },
      { id: cheap, name: 'Rẻ', quantity: 15_000, amount: 15_000 },
    ])
  })

  it('R5: trừ hàng trả, bỏ hoá đơn đã huỷ và hàng đã bị trả hết', async () => {
    const returned = await createProduct()
    await storeWith(productId, returned)
    const sale = await invoice([line(productId, 3, 10_000), line(returned, 2, 5000)])
    await giveBack(sale.id, 1000)
    await giveBack(sale.id, 2000, returned)
    const cancelled = await sell(7)
    await cancelInvoice(deps, admin, cancelled.id, { reason: 'Nhập sai' })

    expect(await top()).toMatchObject([{ id: productId, quantity: 2000, amount: 20_000 }])
  })

  it('R10: hàng ngừng kinh doanh vẫn có', async () => {
    await sell(1)
    await db.update(products).set({ isActive: false }).where(eq(products.id, productId))

    expect(await top()).toMatchObject([{ id: productId, isActive: false }])
  })

  it('chỉ lấy hàng bán nhiều tiền nhất', async () => {
    const ids: string[] = []
    for (let i = 0; i <= TOP_PRODUCTS_LIMIT; i++) ids.push(await createProduct())
    await storeWith(...ids)
    await invoice(ids.map((id, i) => line(id, 1, 1000 + i)))

    const items = await top()

    expect(items).toHaveLength(TOP_PRODUCTS_LIMIT)
    expect(items.map((item) => item.id)).not.toContain(ids[0])
  })
})
