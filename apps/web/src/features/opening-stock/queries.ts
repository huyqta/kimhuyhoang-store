import { type OpeningStockBatch, type OpeningStockLookups } from '@kimhuyhoang/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { t } from '../../i18n/vi'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/pages'

const PAGE_SIZE = 200

const pageQuery = (cursor: string | null) => ({
  limit: PAGE_SIZE,
  ...(cursor && { cursor }),
})

/** Danh mục hàng đang kinh doanh và kho dùng được ở cửa hàng đang làm việc, tải mới lúc đọc file. */
export async function fetchLookups(): Promise<OpeningStockLookups> {
  const [products, warehouses, choices] = await Promise.all([
    fetchAllPages(async (cursor) =>
      unwrap(
        await api.GET('/api/v1/products', { params: { query: { ...pageQuery(cursor), status: 'active' } } }),
      ),
    ),
    fetchAllPages(async (cursor) =>
      unwrap(await api.GET('/api/v1/warehouses', { params: { query: pageQuery(cursor) } })),
    ),
    api.GET('/api/v1/auth/stores').then(unwrap),
  ])
  const storeId = choices.currentStoreId
  return {
    products: products.map(({ id, code }) => ({ id, code })),
    // Kho của cửa hàng đang làm việc và kho tổng; kho đã ngừng không nhận hàng.
    warehouses: warehouses.filter((w) => w.isActive && (w.storeId === null || w.storeId === storeId)),
  }
}

/**
 * Gửi lần lượt từng phiếu "tồn đầu kỳ" đã hoàn thành. Id phiếu có sẵn từ lúc đọc file nên gửi lại
 * sau lỗi là an toàn: phiếu đã lưu được trả về nguyên trạng (R13).
 */
export function useSendOpeningStock() {
  const [sent, setSent] = useState(0)
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (batches: OpeningStockBatch[]) => {
      setSent(0)
      for (const [index, { id, warehouseId, lines }] of batches.entries()) {
        setSent(index)
        unwrap(
          await api.POST('/api/v1/import-docs', {
            body: {
              id,
              warehouseId,
              reason: 'OPENING_STOCK',
              supplierName: '',
              note: t.openingStock.note,
              status: 'DONE',
              items: lines.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitPrice })),
            },
          }),
        )
      }
      setSent(batches.length)
    },
    // Cả khi lỗi: các phiếu đầu có thể đã lưu.
    onSettled: () => client.invalidateQueries({ queryKey: ['import-docs'] }),
  })
  return { ...mutation, sent }
}
