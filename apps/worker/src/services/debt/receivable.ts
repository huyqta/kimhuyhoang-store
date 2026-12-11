import { receivableQuery } from '../../db/queries/receivable'
import type { ServiceDeps } from '../deps'

/** R11: tổng nợ phải thu của mọi khách; nợ gắn với khách nên không lọc theo cửa hàng. */
export async function getTotalReceivable({ db }: ServiceDeps): Promise<number> {
  const row = await receivableQuery(db).get()
  return row?.total ?? 0
}
