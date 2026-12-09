import { newUuid } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { invoiceExists, movementsOf, seedStock, stockOf } from '../../../test/factories/spike-stock'
import { createDb } from '../../db/client'
import { createSpikeSale } from '.'

const deps = { db: createDb(env.DB), now: () => 1000 }

const INVOICE_A = '01900000-0000-7000-8000-0000000000aa'
const INVOICE_B = '01900000-0000-7000-8000-0000000000bb'
const INVOICE_C = '01900000-0000-7000-8000-0000000000cc'
const INVOICE_D = '01900000-0000-7000-8000-0000000000dd'

describe('bán thử bằng một batch', () => {
  it('R2: ghi hoá đơn, trừ tồn và ghi sổ cùng lúc', async () => {
    const pen = await seedStock(5000)
    const book = await seedStock(2000)

    const sale = await createSpikeSale(deps, {
      id: INVOICE_A,
      lines: [
        { productId: pen, quantityMilli: 1500 },
        { productId: book, quantityMilli: 2000 },
      ],
    })

    expect(sale).toEqual({ id: INVOICE_A, createdAt: 1000 })
    expect(await invoiceExists(INVOICE_A)).toBe(true)
    expect(await stockOf(pen)).toBe(3500)
    expect(await stockOf(book)).toBe(0)
    expect(await movementsOf(pen)).toEqual([
      { invoice_id: INVOICE_A, quantity_change: -1500, quantity_after: 3500 },
    ])
  })

  it('R3: một dòng vượt tồn thì hoàn tác cả hoá đơn, kể cả dòng đã đủ hàng', async () => {
    const enough = await seedStock(5000)
    const short = await seedStock(1000)

    const sale = createSpikeSale(deps, {
      id: INVOICE_B,
      lines: [
        { productId: enough, quantityMilli: 1000 },
        { productId: short, quantityMilli: 2000 },
      ],
    })

    await expect(sale).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' })
    expect(await invoiceExists(INVOICE_B)).toBe(false)
    expect(await stockOf(enough)).toBe(5000)
    expect(await stockOf(short)).toBe(1000)
    expect(await movementsOf(enough)).toEqual([])
    expect(await movementsOf(short)).toEqual([])
  })

  it('R3: chặn bán hàng chưa từng có tồn', async () => {
    const unknown = newUuid()

    const sale = createSpikeSale(deps, {
      id: INVOICE_C,
      lines: [{ productId: unknown, quantityMilli: 1000 }],
    })

    await expect(sale).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' })
    expect(await stockOf(unknown)).toBeNull()
    expect(await invoiceExists(INVOICE_C)).toBe(false)
  })

  it('R3: cùng một món trên nhiều dòng bị tính cộng dồn', async () => {
    const pen = await seedStock(3000)
    const twice = (id: string) => ({
      id,
      lines: [
        { productId: pen, quantityMilli: 2000 },
        { productId: pen, quantityMilli: 2000 },
      ],
    })

    await expect(createSpikeSale(deps, twice('01900000-0000-7000-8000-000000000004'))).rejects.toMatchObject({
      code: 'INSUFFICIENT_STOCK',
    })
    expect(await stockOf(pen)).toBe(3000)

    await env.DB.prepare('UPDATE spike_stock SET quantity = 4000 WHERE product_id = ?').bind(pen).run()
    await createSpikeSale(deps, twice('01900000-0000-7000-8000-000000000005'))

    expect(await movementsOf(pen)).toMatchObject([{ quantity_after: 2000 }, { quantity_after: 0 }])
  })

  it('R2: tồn sau từng dòng đúng khi các món xen kẽ nhau', async () => {
    const pen = await seedStock(10_000)
    const book = await seedStock(1000)

    await createSpikeSale(deps, {
      id: '01900000-0000-7000-8000-000000000007',
      lines: [
        { productId: pen, quantityMilli: 1000 },
        { productId: book, quantityMilli: 300 },
        { productId: pen, quantityMilli: 2000 },
      ],
    })

    expect(await movementsOf(pen)).toMatchObject([{ quantity_after: 9000 }, { quantity_after: 7000 }])
    expect(await movementsOf(book)).toMatchObject([{ quantity_after: 700 }])
  })

  it('R2: hoá đơn đủ 20 dòng ghi trọn trong một batch', async () => {
    const pen = await seedStock(20_000)
    const lines = Array.from({ length: 20 }, () => ({ productId: pen, quantityMilli: 1000 }))

    await createSpikeSale(deps, { id: '01900000-0000-7000-8000-000000000006', lines })

    expect(await stockOf(pen)).toBe(0)
    expect(await movementsOf(pen)).toHaveLength(20)
  })

  it('không đổi lỗi khác của database thành thiếu tồn', async () => {
    const pen = await seedStock(5000)
    const input = { id: INVOICE_D, lines: [{ productId: pen, quantityMilli: 1000 }] }
    await createSpikeSale(deps, input)

    await expect(createSpikeSale(deps, input)).rejects.not.toMatchObject({ code: 'INSUFFICIENT_STOCK' })
    expect(await stockOf(pen)).toBe(4000)
  })
})
