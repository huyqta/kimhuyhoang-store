import type { SalesSummary } from '@kimhuyhoang/shared'

/** Doanh thu theo cách xem đang chọn: tổng bán, hoặc đã trừ tiền hàng trả trong ngày (có thể âm). */
export const revenueOf = ({ revenue, returnTotal }: SalesSummary, deductReturns: boolean) =>
  deductReturns ? revenue - returnTotal : revenue
