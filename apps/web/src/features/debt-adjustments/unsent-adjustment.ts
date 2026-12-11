import type { CreateDebtAdjustmentInput } from '@kimhuyhoang/shared'
import { unsentDocs } from '../../lib/unsent-docs'

/** R13: phiếu điều chỉnh đã gửi mà chưa biết kết quả, theo người lập, cửa hàng và khách. */
const adjustments = unsentDocs<CreateDebtAdjustmentInput>()

export const unsentAdjustment = adjustments.get
export const holdAdjustment = adjustments.hold
