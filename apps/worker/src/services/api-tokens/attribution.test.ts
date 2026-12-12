import { type CreateApiTokenInput, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createStore, createWarehouse, db } from '../../../test/factories/catalog'
import { createDebtor } from '../../../test/factories/customers'
import { signIn, testDeps } from '../../../test/factories/users'
import { debtPayments } from '../../db/schema/customers'
import { invoices } from '../../db/schema/sales'
import { getDebtLedger } from '../debt'
import { createDebtPayment } from '../debt-payments'
import type { Actor } from '../deps'
import { cancelInvoice, createInvoice, getInvoiceReceipt } from '../sales'
import { createApiToken, resolveApiToken, revokeApiToken } from '.'

const { deps, clock } = testDeps()
const PRICE = 10_000

let admin: Actor
let staff: Actor
let bot: Actor
let tokenId: string
let tokenCreatedAt: number
let productId: string
let customerId: string

beforeEach(async () => {
  clock.now += 1000
  const storeId = await createStore()
  const warehouseId = await createWarehouse({ storeId, isDefaultForStore: true })
  productId = await createProduct()
  await changeStock(productId, warehouseId, 100_000).run()
  customerId = await createDebtor()

  admin = { ...(await signIn(deps, { role: 'ADMIN' })).actor, currentStoreId: storeId }
  staff = { ...(await signIn(deps)).actor, currentStoreId: storeId }
  const values: CreateApiTokenInput = {
    name: 'Bot bán hàng',
    storeId,
    scopes: ['sales:write', 'debt:write'],
    expiresInDays: null,
  }
  tokenCreatedAt = clock.now
  const created = await createApiToken(deps, admin, values)
  tokenId = created.id
  const resolved = await resolveApiToken(deps, created.token)
  if (!resolved) throw new Error('Token không dùng được')
  bot = resolved.actor
})

/** Bán nợ một món, để có luôn số dư cho phiếu thu. */
async function sell(actor: Actor) {
  clock.now += 1000
  const id = newUuid(clock.now)
  await createInvoice(deps, actor, {
    id,
    customerId,
    items: [{ productId, quantity: 1000, unitPrice: PRICE, discount: 0 }],
    discount: 0,
    paidCash: 0,
    paidTransfer: 0,
  })
  return id
}

async function collect(actor: Actor) {
  clock.now += 1000
  const id = newUuid(clock.now)
  await createDebtPayment(deps, actor, { id, customerId, amount: 1000, method: 'CASH', note: '' })
  return id
}

const invoiceToken = async (id: string) =>
  (await db.select().from(invoices).where(eq(invoices.id, id)).get())?.apiTokenId

const paymentToken = async (id: string) =>
  (await db.select().from(debtPayments).where(eq(debtPayments.id, id)).get())?.apiTokenId

const ledgerTokens = async (actor: Actor) => {
  const { items } = await getDebtLedger(deps, actor, customerId, { page: 1, pageSize: 50 })
  return items.map((entry) => [entry.kind, entry.apiToken?.name ?? null])
}

describe('chứng từ ghi lại API token đã tạo nó', () => {
  it('R14: hoá đơn và phiếu thu tạo bằng token lưu ID của token', async () => {
    const invoiceId = await sell(bot)
    const paymentId = await collect(bot)

    expect(await invoiceToken(invoiceId)).toBe(tokenId)
    expect(await paymentToken(paymentId)).toBe(tokenId)
  })

  it('R14: chứng từ tạo trên web không gắn token nào', async () => {
    const invoiceId = await sell(staff)
    const paymentId = await collect(staff)

    expect(await invoiceToken(invoiceId)).toBeNull()
    expect(await paymentToken(paymentId)).toBeNull()
    expect((await getInvoiceReceipt(deps, admin, invoiceId)).apiToken).toBeNull()
    expect(await ledgerTokens(admin)).toEqual([
      ['PAYMENT', null],
      ['SALE', null],
    ])
  })

  it('R14: Admin vẫn tra được token đã tạo chứng từ sau khi token bị thu hồi', async () => {
    const invoiceId = await sell(bot)
    await collect(bot)
    await revokeApiToken(deps, admin, tokenId)

    expect((await getInvoiceReceipt(deps, admin, invoiceId)).apiToken).toEqual({
      id: tokenId,
      name: 'Bot bán hàng',
      createdAt: tokenCreatedAt,
    })
    expect(await ledgerTokens(admin)).toEqual([
      ['PAYMENT', 'Bot bán hàng'],
      ['SALE', 'Bot bán hàng'],
    ])
  })

  it('R14: dòng huỷ do Admin làm trên web không gắn token của chứng từ gốc', async () => {
    const invoiceId = await sell(bot)
    clock.now += 1000
    await cancelInvoice(deps, admin, invoiceId, { reason: 'Bot lập nhầm' })

    expect(await ledgerTokens(admin)).toEqual([
      ['SALE_CANCEL', null],
      ['SALE', 'Bot bán hàng'],
    ])
  })

  it('R12: người không phải Admin không thấy token nào đã tạo chứng từ', async () => {
    const invoiceId = await sell(bot)

    expect((await getInvoiceReceipt(deps, bot, invoiceId)).apiToken).toBeNull()
    expect(await ledgerTokens(staff)).toEqual([['SALE', null]])
  })
})
