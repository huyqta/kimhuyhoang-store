import type { CreateInvoiceInput } from '@kimhuyhoang/shared'
import { useSyncExternalStore } from 'react'
import { ApiError } from '../../lib/api/errors'
import type { Cart } from './cart'

export interface SendingSale {
  cart: Cart
  input: CreateInvoiceInput
  /** Tiền thừa phải trả khách, để báo sau khi lưu. */
  change: number
  /** Lần gửi này là gửi lại của một lần chưa rõ kết quả. */
  isResend: boolean
}

type UnsentSale = SendingSale &
  ({ status: 'sending' | 'uncertain' } | { status: 'saved'; invoiceNo: string; total: number })

/**
 * R13: đơn đã bấm gửi mà màn hình chưa xử lý xong, theo từng người bán và kho. Giữ ngoài component
 * để chuyển trang hay đăng nhập lại vẫn gửi lại được đúng ID; nhập lại bằng ID mới sẽ ra hai hoá đơn.
 * Chỉ nằm trong bộ nhớ: tải lại trang thì mất, nên màn bán hàng cảnh báo trước khi rời.
 */
const sales = new Map<string, UnsentSale>()
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const unsentSale = (key: string) => sales.get(key)

export function holdSale(key: string, sale: UnsentSale | undefined) {
  if (sale) sales.set(key, sale)
  else sales.delete(key)
  listeners.forEach((listener) => {
    listener()
  })
}

export const useUnsentSale = (key: string) =>
  useSyncExternalStore(
    subscribe,
    () => unsentSale(key),
    () => undefined,
  )

/**
 * Máy chủ có thể đã lưu mà trình duyệt không biết: mất mạng hoặc lỗi 5xx. Khi gửi lại, 401 và 403
 * bị từ chối trước khi máy chủ tìm đơn cũ nên vẫn chưa biết gì thêm.
 */
export function mayBeSaved(error: Error, { isResend }: SendingSale): boolean {
  if (!(error instanceof ApiError) || error.status >= 500) return true
  return isResend && (error.status === 401 || error.status === 403)
}
