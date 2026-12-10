import type { CreateDebtPaymentInput } from '@kimhuyhoang/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { mayBeSaved, unwrap } from '../../lib/api/errors'
import { useCurrentUser } from '../auth/queries'
import { useStoreChoices } from '../stores/queries'
import { holdPayment, unsentKey } from './unsent-payment'

/** Dư nợ và hoá đơn còn nợ. Nằm dưới khoá `customers` để làm mới cùng danh sách khách. */
export function useOpenDebt(customerId: string) {
  return useQuery({
    queryKey: ['customers', 'open-invoices', customerId],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/customers/{id}/open-invoices', { params: { path: { id: customerId } } })),
  })
}

export function useDebtPaymentReceipt(id: string) {
  return useQuery({
    queryKey: ['debt-payments', 'receipt', id],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/debt-payments/{id}/receipt', { params: { path: { id } } })),
  })
}

/** Khoá phiếu đang gửi dở của một khách, theo người đang đăng nhập và cửa hàng đang làm việc. */
export function useUnsentKey(customerId: string) {
  const userId = useCurrentUser().data?.id ?? ''
  const storeId = useStoreChoices().data?.currentStoreId ?? ''
  return unsentKey(userId, storeId, customerId)
}

/** Gửi phiếu thu; phiếu chưa rõ kết quả được giữ trong `unsent-payment` để gửi lại đúng ID. */
export function useCreateDebtPayment(key: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ input }: { input: CreateDebtPaymentInput; isResend: boolean }) => {
      const { invoiceIds, ...body } = input
      return unwrap(
        await api.POST('/api/v1/debt-payments', {
          body: { ...body, ...(invoiceIds && { invoiceIds }) },
        }),
      )
    },
    // Mất mạng thì phải báo lỗi để người thu bấm gửi lại, không âm thầm chờ.
    networkMode: 'always',
    onMutate: ({ input }) => {
      holdPayment(key, input)
    },
    onSuccess: () => {
      holdPayment(key, undefined)
    },
    onError: (error, { isResend }) => {
      if (!mayBeSaved(error, isResend)) holdPayment(key, undefined)
    },
    // Cả khi lỗi: dư nợ đang hiện có thể đã cũ.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['customers'] })
    },
  })
}
