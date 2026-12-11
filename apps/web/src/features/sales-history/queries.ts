import {
  type CancelDocInput,
  type CreateSaleReturnInput,
  type InvoiceListQuery,
  type InvoiceSort,
  PAGE_SIZE_MAX,
} from '@kimhuyhoang/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { t } from '../../i18n/vi'
import { api } from '../../lib/api/client'
import { ApiError, mayBeSaved, unwrap } from '../../lib/api/errors'
import { fetchAllPages } from '../../lib/api/fetch-all'
import type { ListParams } from '../inventory-docs/use-doc-list'
import { unsentReturns } from './unsent-return'

type InvoiceFilters = ListParams<InvoiceSort> & {
  [Key in 'status' | 'customerId' | 'createdBy']: InvoiceListQuery[Key] | undefined
}

const queryOf = ({ status, customerId, createdBy, ...params }: InvoiceFilters) => ({
  ...params,
  ...(status && { status }),
  ...(customerId && { customerId }),
  ...(createdBy && { createdBy }),
})

const getInvoices = async (query: ReturnType<typeof queryOf>) =>
  unwrap(await api.GET('/api/v1/invoices', { params: { query } }))

export function useInvoices(filters: InvoiceFilters) {
  const query = queryOf(filters)
  return useQuery({
    queryKey: ['invoices', 'list', query],
    queryFn: () => getInvoices(query),
    placeholderData: keepPreviousData,
  })
}

/** 100 trang × 100 dòng = 10.000 hoá đơn một file. */
const EXPORT_MAX_PAGES = 100

/** Mọi hoá đơn khớp bộ lọc (không chỉ trang đang xem), để xuất Excel. */
export function fetchAllInvoices(filters: InvoiceFilters) {
  return fetchAllPages(async (cursor) => {
    const page = Number(cursor ?? 1)
    const { items, total } = await getInvoices({ ...queryOf(filters), page, pageSize: PAGE_SIZE_MAX })
    // Báo ngay ở trang đầu, không tốn lượt đọc D1 cho một file sẽ không tạo được.
    if (total > EXPORT_MAX_PAGES * PAGE_SIZE_MAX) throw new ApiError(0, t.excel.tooManyInvoices)
    return { items, nextCursor: page * PAGE_SIZE_MAX < total ? String(page + 1) : null }
  }, EXPORT_MAX_PAGES)
}

// Huỷ và trả hàng đổi hoá đơn, tồn kho (kèm sổ kho) và dư nợ khách.
const STALE_AFTER_CHANGE = ['invoices', 'products', 'customers', 'stock-card'] as const

function useRefreshAfterChange() {
  const client = useQueryClient()
  return () => Promise.all(STALE_AFTER_CHANGE.map((key) => client.invalidateQueries({ queryKey: [key] })))
}

/** R5: huỷ hoá đơn. Cả khi lỗi cũng làm mới: có thể người khác vừa huỷ. */
export function useCancelInvoice(id: string) {
  const refresh = useRefreshAfterChange()
  return useMutation({
    mutationFn: async (body: CancelDocInput) =>
      unwrap(await api.POST('/api/v1/invoices/{id}/cancel', { params: { path: { id } }, body })),
    onSettled: refresh,
  })
}

/** R5: huỷ phiếu trả. */
export function useCancelSaleReturn(id: string) {
  const refresh = useRefreshAfterChange()
  return useMutation({
    mutationFn: async (body: CancelDocInput) =>
      unwrap(await api.POST('/api/v1/sale-returns/{id}/cancel', { params: { path: { id } }, body })),
    onSettled: refresh,
  })
}

/** Số còn trả được và các phiếu trả của một hoá đơn. */
export function useReturnable(id: string) {
  return useQuery({
    queryKey: ['invoices', 'returnable', id],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/invoices/{id}/returnable', { params: { path: { id } } })),
  })
}

/** Gửi phiếu trả; phiếu chưa rõ kết quả được giữ lại để gửi lại đúng ID (R13). */
export function useCreateSaleReturn(invoiceId: string, key: string) {
  const refresh = useRefreshAfterChange()
  return useMutation({
    mutationFn: async ({ input }: { input: CreateSaleReturnInput; isResend: boolean }) =>
      unwrap(
        await api.POST('/api/v1/invoices/{id}/returns', {
          params: { path: { id: invoiceId } },
          body: input,
        }),
      ),
    // Mất mạng thì phải báo lỗi để người trả bấm gửi lại, không âm thầm chờ.
    networkMode: 'always',
    onMutate: ({ input }) => {
      unsentReturns.hold(key, input)
    },
    onSuccess: () => {
      unsentReturns.hold(key, undefined)
    },
    onError: (error, { isResend }) => {
      if (!mayBeSaved(error, isResend)) unsentReturns.hold(key, undefined)
    },
    // Cả khi lỗi: số còn trả được đang hiện có thể đã cũ.
    onSettled: () => {
      void refresh()
    },
  })
}
