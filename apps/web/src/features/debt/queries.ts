import type { DebtLedgerQuery } from '@kimhuyhoang/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/fetch-all'

// Cả hai nằm dưới khoá `customers`: bán, thu, trả hay huỷ làm mới cùng danh sách khách.

export function useDebtLedger(customerId: string, query: DebtLedgerQuery) {
  return useQuery({
    queryKey: ['customers', 'debt-ledger', customerId, query],
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/customers/{id}/debt-ledger', {
          params: { path: { id: customerId }, query },
        }),
      ),
    placeholderData: keepPreviousData,
  })
}

/** Toàn bộ khách đang nợ, để lọc theo cửa hàng, số tiền, tuổi nợ trên trình duyệt. */
export function useDebtors() {
  return useQuery({
    // Ba phần: khoá hai phần `['customers', q]` là của ô tìm khách.
    queryKey: ['customers', 'debtors', 'list'],
    queryFn: () =>
      fetchAllPages(async (cursor, limit) =>
        unwrap(await api.GET('/api/v1/debtors', { params: { query: { limit, ...(cursor && { cursor }) } } })),
      ),
  })
}
