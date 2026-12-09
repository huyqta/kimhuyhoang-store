import type { UseQueryResult } from '@tanstack/react-query'
import { useStoreChoices, useWarehouses } from '../stores/queries'

/**
 * Dữ liệu cho form phiếu kho: kho của cửa hàng đang làm việc và kho tổng (kho đã ngừng không nhận
 * hay xuất hàng), cộng phiếu đang mở nếu có `id`.
 */
export function useDocEditorData(doc: UseQueryResult, id: string | null) {
  const choices = useStoreChoices()
  const warehouses = useWarehouses()
  const storeId = choices.data?.currentStoreId ?? null
  const active = (warehouses.data ?? []).filter((w) => w.isActive)
  return {
    error: doc.error ?? choices.error ?? warehouses.error,
    ready: choices.data !== undefined && warehouses.data !== undefined && (id === null || !!doc.data),
    storeId,
    /** Mọi kho đang hoạt động, kể cả của cửa hàng khác: kho nhận của phiếu chuyển (R7). */
    active,
    usable: active.filter((w) => w.storeId === null || w.storeId === storeId),
    retry: () => {
      void doc.refetch()
      void choices.refetch()
      void warehouses.refetch()
    },
  }
}
