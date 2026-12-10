import type { Invoice, InvoiceQuery } from '@kimhuyhoang/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

type InvoiceListParams = Pick<InvoiceQuery, 'page' | 'pageSize' | 'sort' | 'order'> & {
  from?: string
  to?: string
  status?: Invoice['status']
  createdBy?: string
  customerId?: string
}

export function useInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: ['invoices', 'list', params],
    queryFn: async () => unwrap(await api.GET('/api/v1/invoices', { params: { query: params } })),
    // Giữ trang cũ trong lúc tải trang mới, để bảng không nháy.
    placeholderData: keepPreviousData,
  })
}
