import {
  assignCategories,
  flattenCategoryTree,
  type ImportEntry,
  PRODUCT_IMPORT_CHUNK_SIZE,
  type ProductImportResult,
  typedCodesFirst,
} from '@kimhuyhoang/shared'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { fetchCategories, useRefreshCategories } from '../categories/queries'
import { useRefreshProducts } from '../products/queries'

/** Tải lại cây trước khi tạo, để lần gửi lại không tạo trùng nhóm. */
async function toRows(entries: ImportEntry[]) {
  if (entries.every(({ newCategory }) => !newCategory)) return entries.map(({ row }) => row)
  const categories = flattenCategoryTree(await fetchCategories())
  return assignCategories(entries, categories, async (body) =>
    unwrap(await api.POST('/api/v1/categories', { body })),
  )
}

/** Tạo nhóm còn thiếu rồi gửi lần lượt từng lô. Gửi lại sau lỗi là an toàn: dòng đã lưu mang cùng id (R13). */
export function useImportProducts() {
  const [sent, setSent] = useState(0)
  const refreshProducts = useRefreshProducts()
  const refreshCategories = useRefreshCategories()
  const mutation = useMutation({
    mutationFn: async (entries: ImportEntry[]) => {
      setSent(0)
      const rows = typedCodesFirst(await toRows(entries))
      const failed: ProductImportResult['failed'] = []
      for (let start = 0; start < rows.length; start += PRODUCT_IMPORT_CHUNK_SIZE) {
        setSent(start)
        const chunk = rows.slice(start, start + PRODUCT_IMPORT_CHUNK_SIZE)
        const result = unwrap(await api.POST('/api/v1/products/import', { body: { rows: chunk } }))
        failed.push(...result.failed)
      }
      return failed
    },
    onSettled: () => Promise.all([refreshProducts(), refreshCategories()]),
  })
  return { ...mutation, sent }
}
