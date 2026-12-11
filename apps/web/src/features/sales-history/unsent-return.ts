import type { CreateSaleReturnInput } from '@kimhuyhoang/shared'
import { unsentDocs } from '../../lib/unsent-docs'

/** R13: phiếu trả đã gửi mà chưa biết kết quả, theo người lập và hoá đơn. */
export const unsentReturns = unsentDocs<CreateSaleReturnInput>()
