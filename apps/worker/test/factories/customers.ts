import { newUuid } from '@kimhuyhoang/shared'
import { runBatch } from '../../src/db/batch'
import { customers } from '../../src/db/schema/customers'
import { buildAdjustment } from '../../src/services/debt'
import { db } from './catalog'
import { createUser } from './users'

let lastPhone = 0

/** Khách có số điện thoại, tức được ghi nợ tới `debtLimit`. */
export async function createDebtor(
  debtLimit = 1_000_000,
  values: Partial<typeof customers.$inferInsert> = {},
) {
  const id = newUuid()
  await db.insert(customers).values({
    id,
    code: id,
    name: 'Chị Lan',
    phone: `09${String(++lastPhone).padStart(8, '0')}`,
    debtLimit,
    createdAt: 0,
    ...values,
  })
  return id
}

/** Cho khách nợ thêm bằng bút toán điều chỉnh, không cần dựng hoá đơn. */
export async function addDebt(customerId: string, storeId: string, amount: number) {
  const author = await createUser({ role: 'ADMIN' })
  await runBatch(
    db,
    buildAdjustment(db, {
      customerId,
      storeId,
      amount,
      refId: newUuid(),
      createdBy: author.id,
      now: Date.now(),
      newId: newUuid,
    }),
  )
}
