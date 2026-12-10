import type { CancelDocInput, InvoiceListQuery, InvoiceSort } from '@kimhuyhoang/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import type { ListParams } from '../inventory-docs/use-doc-list'

type InvoiceFilters = ListParams<InvoiceSort> & {
  [Key in 'status' | 'customerId' | 'createdBy']: InvoiceListQuery[Key] | undefined
}

export function useInvoices({ status, customerId, createdBy, ...params }: InvoiceFilters) {
  const query = {
    ...params,
    ...(status && { status }),
    ...(customerId && { customerId }),
    ...(createdBy && { createdBy }),
  }
  return useQuery({
    queryKey: ['invoices', 'list', query],
    queryFn: async () => unwrap(await api.GET('/api/v1/invoices', { params: { query } })),
    placeholderData: keepPreviousData,
  })
}

// Huỷ đổi hoá đơn, tồn kho (kèm sổ kho) và dư nợ khách.
const STALE_AFTER_CANCEL = ['invoices', 'products', 'customers', 'stock-card'] as const

/** R5: huỷ hoá đơn. Cả khi lỗi cũng làm mới: có thể người khác vừa huỷ. */
export function useCancelInvoice(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: CancelDocInput) =>
      unwrap(await api.POST('/api/v1/invoices/{id}/cancel', { params: { path: { id } }, body })),
    onSettled: () =>
      Promise.all(STALE_AFTER_CANCEL.map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}
