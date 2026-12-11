import { ErrorCode, type OpeningStockBatch, type OpeningStockLookups } from '@kimhuyhoang/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { t } from '../../i18n/vi'
import { api } from '../../lib/api/client'
import { ApiError, unwrap } from '../../lib/api/errors'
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

async function sendBatch({ id, warehouseId, lines }: OpeningStockBatch) {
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

/** Phiếu máy chủ không nhận vì có hàng đã khai tồn đầu kỳ; `reason` nói hàng nào. */
export interface RefusedBatch {
  batch: OpeningStockBatch
  reason: string
}

/**
 * Gửi lần lượt từng phiếu "tồn đầu kỳ" đã hoàn thành. Phiếu bị từ chối vì đã khai (F3) thì ghi lại
 * rồi gửi tiếp; lỗi khác thì dừng. Id phiếu có sẵn từ lúc đọc file nên gửi lại sau lỗi là an toàn:
 * phiếu đã lưu được trả về nguyên trạng (R13).
 */
export function useSendOpeningStock() {
  const [sent, setSent] = useState(0)
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (batches: OpeningStockBatch[]) => {
      setSent(0)
      const refused: RefusedBatch[] = []
      for (const [index, batch] of batches.entries()) {
        setSent(index)
        try {
          await sendBatch(batch)
        } catch (error) {
          if (!(error instanceof ApiError) || error.code !== ErrorCode.OpeningStockExists) throw error
          refused.push({ batch, reason: error.message })
        }
      }
      setSent(batches.length)
      return refused
    },
    // Cả khi lỗi: các phiếu đầu có thể đã lưu.
    onSettled: () => client.invalidateQueries({ queryKey: ['import-docs'] }),
  })
  return { ...mutation, sent }
}
