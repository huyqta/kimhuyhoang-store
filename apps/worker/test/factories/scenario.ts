import { lineAmount, newUuid } from '@kimhuyhoang/shared'
import { createProduct } from './catalog'
import { createDebtor } from './customers'
import { adminInStore, call } from './http'

const STORE_COUNT = 3
const PRODUCT_COUNT = 4
const CUSTOMER_COUNT = 3
const UNIT_PRICE = 10_000
/** Một cái (R9: số lượng × 1000). */
const ONE = 1000

type Store = Awaited<ReturnType<typeof adminInStore>>

interface Doc {
  id: string
  store: Store
}

interface Sale extends Doc {
  productIds: string[]
}

/** Mulberry32: cùng seed thì cùng chuỗi thao tác, để chạy lại được khi lỗi. */
function randomFrom(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
  /** Số nguyên trong [1, max]. */
  const upTo = (max: number) => 1 + Math.floor(next() * max)
  const pick = <T>(items: readonly T[]): T => {
    const item = items[upTo(items.length) - 1]
    if (item === undefined) throw new Error('Không có gì để chọn')
    return item
  }
  return { upTo, pick }
}

/**
 * Nhiều cửa hàng dùng chung hàng và khách; mỗi `step` là một thao tác ngẫu nhiên qua API thật.
 * Server được phép từ chối bằng 409 (hết tồn, đã huỷ, thu quá nợ…); mã khác là lỗi.
 */
export async function createScenario(seed: number) {
  const random = randomFrom(seed)
  const stores: Store[] = []
  for (let i = 0; i < STORE_COUNT; i++) stores.push(await adminInStore({ isDefaultForStore: true }))
  const products: string[] = []
  for (let i = 0; i < PRODUCT_COUNT; i++) products.push(await createProduct())
  const customers: string[] = []
  for (let i = 0; i < CUSTOMER_COUNT; i++) customers.push(await createDebtor(1_000_000_000))

  const inventoryDocs: Doc[] = []
  const sales: Sale[] = []
  const returns: Doc[] = []

  /** `true` nếu server nhận thao tác. */
  async function post(store: Store, path: string, body: object) {
    const response = await call('POST', path, { cookie: store.cookie, body })
    if (response.ok) return true
    if (response.status === 409) return false
    throw new Error(`POST ${path}: ${String(response.status)} ${await response.text()}`)
  }

  const someProducts = () => [...new Set([random.pick(products), random.pick(products)])]
  const linesOf = (productIds: string[], maxUnits: number) =>
    productIds.map((productId) => ({ productId, quantity: random.upTo(maxUnits) * ONE }))

  async function saveInventoryDoc(store: Store, path: string, body: object) {
    const id = newUuid()
    const saved = await post(store, path, { id, warehouseId: store.warehouseId, note: '', ...body })
    if (saved) inventoryDocs.push({ id, store })
    return saved
  }

  const importGoods = (store = random.pick(stores), productIds = someProducts()) =>
    saveInventoryDoc(store, '/import-docs', {
      reason: 'PURCHASE',
      supplierName: '',
      status: 'DONE',
      items: linesOf(productIds, 20).map((line) => ({ ...line, unitPrice: random.upTo(9) * 1000 })),
    })

  const exportGoods = () =>
    saveInventoryDoc(random.pick(stores), '/export-docs', {
      reason: 'DISPOSAL',
      items: linesOf(someProducts(), 3),
    })

  function transferGoods() {
    const from = random.pick(stores)
    const to = random.pick(stores.filter((store) => store !== from))
    return saveInventoryDoc(from, '/transfer-docs', {
      toWarehouseId: to.warehouseId,
      items: linesOf(someProducts(), 3),
    })
  }

  async function sell(payment: 'cash' | 'debt' | 'partial') {
    const store = random.pick(stores)
    const id = newUuid()
    const items = linesOf(someProducts(), 3).map((line) => ({
      ...line,
      unitPrice: UNIT_PRICE,
      discount: 0,
    }))
    const total = items.reduce((sum, item) => sum + lineAmount(item.unitPrice, item.quantity), 0)
    const paidCash = { cash: total, debt: 0, partial: UNIT_PRICE / 2 }[payment]
    const customerId = payment === 'cash' ? null : random.pick(customers)
    const saved = await post(store, '/invoices', {
      id,
      customerId,
      items,
      discount: 0,
      paidCash,
      paidTransfer: 0,
    })
    if (saved) sales.push({ id, store, productIds: items.map((item) => item.productId) })
    return saved
  }

  /** Thu một phần hoặc toàn bộ nợ, có thể ở cửa hàng khác nơi bán (R11). */
  async function collectDebt() {
    const store = random.pick(stores)
    const customerId = random.pick(customers)
    const response = await call('GET', `/customers/${customerId}/open-invoices`, { cookie: store.cookie })
    if (!response.ok) throw new Error(`GET open-invoices: ${String(response.status)}`)
    const { debtBalance } = await response.json<{ debtBalance: number }>()
    if (debtBalance <= 0) return false
    return post(store, '/debt-payments', {
      id: newUuid(),
      customerId,
      amount: random.pick([debtBalance, random.upTo(debtBalance)]),
      method: 'CASH',
      note: '',
    })
  }

  const adjustDebt = () =>
    post(random.pick(stores), '/debt-adjustments', {
      id: newUuid(),
      customerId: random.pick(customers),
      direction: random.pick(['INCREASE', 'DECREASE']),
      amount: random.upTo(5) * 1000,
      reason: 'Đối soát',
    })

  async function returnGoods() {
    if (sales.length === 0) return false
    const sale = random.pick(sales)
    const id = newUuid()
    const saved = await post(sale.store, `/invoices/${sale.id}/returns`, {
      id,
      items: [{ productId: random.pick(sale.productIds), quantity: ONE }],
      refundMethod: 'CASH',
    })
    if (saved) returns.push({ id, store: sale.store })
    return saved
  }

  /** Có thể chọn trúng chứng từ đã huỷ: server phải từ chối và không ghi gì thêm. */
  async function cancel(docs: Doc[], resource: string) {
    if (docs.length === 0) return false
    const { id, store } = random.pick(docs)
    return post(store, `/${resource}/${id}/cancel`, { reason: 'Nhập sai' })
  }

  const actions = {
    import: () => importGoods(),
    export: exportGoods,
    transfer: transferGoods,
    cashSale: () => sell('cash'),
    debtSale: () => sell('debt'),
    partialSale: () => sell('partial'),
    collectDebt,
    adjustDebt,
    return: returnGoods,
    cancelSale: () => cancel(sales, 'invoices'),
    cancelReturn: () => cancel(returns, 'sale-returns'),
    cancelInventoryDoc: () => cancel(inventoryDocs, 'inventory-docs'),
  }
  const names = Object.keys(actions) as (keyof typeof actions)[]

  // Mỗi cửa hàng có hàng sẵn, không thì phần lớn thao tác đầu bị từ chối vì hết tồn.
  for (const store of stores) await importGoods(store, products)

  return {
    names,
    async step() {
      const name = random.pick(names)
      return { name, accepted: await actions[name]() }
    },
  }
}
