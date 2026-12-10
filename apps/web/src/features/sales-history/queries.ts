import type { InvoiceListQuery, InvoiceSort } from '@kimhuyhoang/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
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
