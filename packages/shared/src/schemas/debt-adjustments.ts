import { z } from 'zod'
import { Id } from './id'

export const DEBT_ADJUSTMENT_REASON_MAX_LENGTH = 200
const MAX_AMOUNT = 1_000_000_000_000

export const DebtAdjustmentDirection = z.enum(['DECREASE', 'INCREASE'])

export type DebtAdjustmentDirection = z.infer<typeof DebtAdjustmentDirection>

/** F8: phiếu điều chỉnh công nợ (xoá nợ, sửa sai), chỉ Admin. Cửa hàng lấy từ phiên (R12). */
export const CreateDebtAdjustmentInput = z
  .object({
    /** R13: do trình duyệt sinh (UUID v7) ngay khi mở form. */
    id: z.uuidv7(),
    customerId: Id,
    direction: DebtAdjustmentDirection,
    /** R9: VNĐ, luôn dương; tăng hay giảm do `direction`. Giảm không được vượt dư nợ. */
    amount: z.number().int().min(1).max(MAX_AMOUNT),
    reason: z.string().normalize('NFC').trim().min(1).max(DEBT_ADJUSTMENT_REASON_MAX_LENGTH),
  })
  .meta({ id: 'CreateDebtAdjustmentInput' })

export type CreateDebtAdjustmentInput = z.infer<typeof CreateDebtAdjustmentInput>

export const DebtAdjustment = z
  .object({
    id: z.string(),
    customerId: z.string(),
    /** R9: VNĐ, dương là tăng nợ, âm là giảm nợ. */
    amount: z.number().int(),
    reason: z.string(),
    createdAt: z.number().int(),
  })
  .meta({ id: 'DebtAdjustment' })

export type DebtAdjustment = z.infer<typeof DebtAdjustment>
