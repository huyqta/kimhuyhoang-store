import { type Customer, mergeCatalog, type PosCatalog } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { mayBeSaved, unwrap } from '../../lib/api/errors'
import { holdSale, type SendingSale } from './unsent-sale'

const catalogKey = ['pos', 'catalog'] as const
const REFRESH_MS = 120_000

const fetchCatalog = async (since?: number) =>
  unwrap(
    await api.GET('/api/v1/pos/catalog', {
      params: { query: since === undefined ? {} : { since } },
    }),
  )

/**
 * Danh mục bán hàng: tải toàn bộ khi mở màn hình, sau đó chỉ lấy phần thay đổi. `gcTime: 0` để lần
 * mở sau tải lại từ đầu (bản cập nhật không báo hàng đã bị xoá hẳn).
 */
export function usePosCatalog() {
  const client = useQueryClient()
  return useQuery({
    queryKey: catalogKey,
    queryFn: async () => {
      const current = client.getQueryData<PosCatalog>(catalogKey)
      if (!current) return fetchCatalog()
      const changes = await fetchCatalog(current.syncedAt)
      // Cửa hàng đổi kho bán hàng: số tồn đang giữ là của kho cũ.
      return changes.warehouseId === current.warehouseId ? mergeCatalog(current, changes) : fetchCatalog()
    },
    refetchInterval: REFRESH_MS,
    gcTime: 0,
  })
}

/** Khách đang chọn với dư nợ, hạn mức, số điện thoại mới nhất (nơi khác có thể vừa đổi). */
export function useCurrentCustomer(selected: Customer | null): Customer | null {
  const { data } = useQuery({
    queryKey: ['customers', 'one', selected?.id],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/customers/{id}', { params: { path: { id: selected?.id ?? '' } } })),
    enabled: selected !== null,
    refetchInterval: REFRESH_MS,
  })
  return selected && (data ?? selected)
}

/** Gửi hoá đơn; kết quả ghi vào `unsent-sale` để không mất khi người bán rời màn hình giữa chừng. */
export function useCreateInvoice(key: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ input }: SendingSale) => {
      const { soldDate, allowOverLimit, ...body } = input
      return unwrap(
        await api.POST('/api/v1/invoices', {
          body: { ...body, ...(soldDate && { soldDate }), ...(allowOverLimit && { allowOverLimit }) },
        }),
      )
    },
    // Mất mạng thì phải báo lỗi để người bán bấm gửi lại, không âm thầm chờ.
    networkMode: 'always',
    onMutate: (sale) => {
      holdSale(key, { ...sale, status: 'sending' })
    },
    onSuccess: ({ invoiceNo, total }, sale) => {
      holdSale(key, { ...sale, status: 'saved', invoiceNo, total })
    },
    onError: (error, sale) => {
      holdSale(key, mayBeSaved(error, sale.isResend) ? { ...sale, status: 'uncertain' } : undefined)
    },
    // Cả khi lỗi: tồn hoặc dư nợ đang hiện có thể đã cũ.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: catalogKey })
      void client.invalidateQueries({ queryKey: ['customers'] })
    },
  })
}
