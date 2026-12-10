import { newUuid } from '@kimhuyhoang/shared'
import { customers } from '../../src/db/schema/customers'
import { db } from './catalog'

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
