import type { CancelDocInput } from '@kimhuyhoang/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'

const DOC_KEYS = [['import-docs'], ['export-docs'], ['transfer-docs']] as const

/** R5: huỷ phiếu kho; tồn đổi nên làm mới cả ba danh sách phiếu và tồn hàng. */
export function useCancelInventoryDoc(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: CancelDocInput) =>
      unwrap(await api.POST('/api/v1/inventory-docs/{id}/cancel', { params: { path: { id } }, body })),
    onSettled: () =>
      Promise.all([...DOC_KEYS, ['products']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}
