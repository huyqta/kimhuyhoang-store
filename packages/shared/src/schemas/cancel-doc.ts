import { z } from 'zod'

export const CANCEL_REASON_MAX_LENGTH = 200

/** R5: huỷ phiếu kho hoặc hoá đơn bắt buộc có lý do. */
export const CancelDocInput = z
  .object({ reason: z.string().normalize('NFC').trim().min(1).max(CANCEL_REASON_MAX_LENGTH) })
  .meta({ id: 'CancelDocInput' })

export type CancelDocInput = z.infer<typeof CancelDocInput>

/** R5: ai huỷ, lúc nào, vì sao; `null` khi chứng từ chưa huỷ. */
export const DocCancellation = z
  .object({
    cancelledByName: z.string(),
    cancelledAt: z.number().int(),
    reason: z.string(),
  })
  .nullable()

export type DocCancellation = z.infer<typeof DocCancellation>

export const CancelledDoc = z
  .object({
    id: z.string(),
    docNo: z.string(),
    status: z.literal('CANCELLED'),
    cancelledAt: z.number().int(),
  })
  .meta({ id: 'CancelledDoc' })

export type CancelledDoc = z.infer<typeof CancelledDoc>
