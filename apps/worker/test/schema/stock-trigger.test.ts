import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { warehouses } from '../../src/db/schema/stores'
import { changeStock, createProduct, createWarehouse, db, quantityOf } from '../factories/catalog'

const setup = async (allowNegativeStock = false) => ({
  product: await createProduct(),
  warehouse: await createWarehouse({ allowNegativeStock }),
})

const allowNegative = (warehouse: string, allowNegativeStock: boolean) =>
  db.update(warehouses).set({ allowNegativeStock }).where(eq(warehouses.id, warehouse))

describe('trigger chặn tồn âm trên stock', () => {
  it('R3: chặn dòng tồn mới bị âm khi kho không cho phép', async () => {
    const { product, warehouse } = await setup()

    await expect(changeStock(product, warehouse, -1000).run()).rejects.toThrow('INSUFFICIENT_STOCK')

    expect(await quantityOf(product, warehouse)).toBeUndefined()
  })

  it('R3: chặn trừ quá tồn hiện có, cho trừ đúng bằng tồn', async () => {
    const { product, warehouse } = await setup()
    await changeStock(product, warehouse, 3000).run()

    await expect(changeStock(product, warehouse, -3001).run()).rejects.toThrow('INSUFFICIENT_STOCK')
    await changeStock(product, warehouse, -3000).run()

    expect(await quantityOf(product, warehouse)).toBe(0)
  })

  it('R3: một câu lệnh vượt tồn thì cả batch được hoàn tác', async () => {
    const { product, warehouse } = await setup()
    const other = await createProduct()
    await changeStock(product, warehouse, 5000).run()

    const batch = env.DB.batch([changeStock(product, warehouse, -1000), changeStock(other, warehouse, -1000)])

    await expect(batch).rejects.toThrow('INSUFFICIENT_STOCK')
    expect(await quantityOf(product, warehouse)).toBe(5000)
  })

  it('R3: kho cho phép tồn âm thì được trừ quá tồn', async () => {
    const { product, warehouse } = await setup(true)

    await changeStock(product, warehouse, -1000).run()
    await changeStock(product, warehouse, -500).run()

    expect(await quantityOf(product, warehouse)).toBe(-1500)
  })

  it('R3: tắt cho phép tồn âm khi đang âm thì vẫn nhập bù được, không trừ thêm được', async () => {
    const { product, warehouse } = await setup(true)
    await changeStock(product, warehouse, -5000).run()
    await allowNegative(warehouse, false)

    await changeStock(product, warehouse, 3000).run()
    await expect(changeStock(product, warehouse, -1).run()).rejects.toThrow('INSUFFICIENT_STOCK')

    expect(await quantityOf(product, warehouse)).toBe(-2000)
  })
})
