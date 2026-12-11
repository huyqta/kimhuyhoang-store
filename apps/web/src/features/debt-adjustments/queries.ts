import type { CreateDebtAdjustmentInput } from '@kimhuyhoang/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api/client'
import { mayBeSaved, unwrap } from '../../lib/api/errors'
import { holdAdjustment } from './unsent-adjustment'

/** Gửi phiếu điều chỉnh; phiếu chưa rõ kết quả được giữ lại để gửi lại đúng ID (R13). */
export function useCreateDebtAdjustment(key: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ input }: { input: CreateDebtAdjustmentInput; isResend: boolean }) =>
      unwrap(await api.POST('/api/v1/debt-adjustments', { body: input })),
    // Mất mạng thì phải báo lỗi để người lập bấm gửi lại, không âm thầm chờ.
    networkMode: 'always',
    onMutate: ({ input }) => {
      holdAdjustment(key, input)
    },
    onSuccess: () => {
      holdAdjustment(key, undefined)
    },
    onError: (error, { isResend }) => {
      if (!mayBeSaved(error, isResend)) holdAdjustment(key, undefined)
    },
    // Cả khi lỗi: dư nợ đang hiện có thể đã cũ.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['customers'] })
    },
  })
}
