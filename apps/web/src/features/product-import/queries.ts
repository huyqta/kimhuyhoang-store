import {
  PRODUCT_IMPORT_CHUNK_SIZE,
  type ProductImportResult,
  type ProductImportRow,
  typedCodesFirst,
} from '@kimhuyhoang/shared'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import { useRefreshProducts } from '../products/queries'

/** Gửi lần lượt từng lô. Gửi lại sau lỗi là an toàn: dòng đã lưu mang cùng id (R13). */
export function useImportProducts() {
  const [sent, setSent] = useState(0)
  const mutation = useMutation({
    mutationFn: async (input: ProductImportRow[]) => {
      const rows = typedCodesFirst(input)
      const failed: ProductImportResult['failed'] = []
      for (let start = 0; start < rows.length; start += PRODUCT_IMPORT_CHUNK_SIZE) {
        setSent(start)
        const chunk = rows.slice(start, start + PRODUCT_IMPORT_CHUNK_SIZE)
        const result = unwrap(await api.POST('/api/v1/products/import', { body: { rows: chunk } }))
        failed.push(...result.failed)
      }
      return failed
    },
    onSettled: useRefreshProducts(),
  })
  return { ...mutation, sent }
}
