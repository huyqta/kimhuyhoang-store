import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

export function useInvoiceReceipt(id: string) {
  return useQuery({
    queryKey: ['invoices', 'receipt', id],
    queryFn: async () => unwrap(await api.GET('/api/v1/invoices/{id}/receipt', { params: { path: { id } } })),
  })
}
