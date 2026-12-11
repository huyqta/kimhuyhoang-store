import type { CreateDebtPaymentInput } from '@kimhuyhoang/shared'
import { unsentDocs } from '../../lib/unsent-docs'

/** R13: phiếu thu đã gửi mà chưa biết kết quả, theo người thu, cửa hàng và khách. */
const payments = unsentDocs<CreateDebtPaymentInput>()

export const unsentKey = (userId: string, storeId: string, customerId: string) =>
  `${userId}/${storeId}/${customerId}`

export const unsentPayment = payments.get
export const holdPayment = payments.hold
