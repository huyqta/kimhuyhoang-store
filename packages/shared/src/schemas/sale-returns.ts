import { z } from 'zod'
import { DebtPaymentMethod } from './debt-payments'
import { DocLineView } from './doc-lines'
import { Id } from './id'
import { INVOICE_MAX_ITEMS, InvoiceStatus } from './invoices'
import { Amount } from './products'

/** F5: phiếu trả hàng của một hoá đơn. Hoá đơn gốc nằm trên đường dẫn, cửa hàng lấy từ phiên (R12). */
export const CreateSaleReturnInput = z
  .object({
    /** R13: do trình duyệt sinh (UUID v7) ngay khi mở form. */
    id: z.uuidv7(),
    items: z
      .array(
        z.object({
          productId: Id,
          /** R9: số lượng trả × 1000. */
          quantity: Amount.min(1),
        }),
      )
      .min(1)
      .max(INVOICE_MAX_ITEMS)
      .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
        error: 'Mỗi hàng chỉ xuất hiện một dòng',
      }),
    /** Cách trả lại tiền cho phần không trừ được vào nợ. */
    refundMethod: DebtPaymentMethod,
  })
  .meta({ id: 'CreateSaleReturnInput' })

export type CreateSaleReturnInput = z.infer<typeof CreateSaleReturnInput>

export const SaleReturn = z
  .object({
    id: z.string(),
    docNo: z.string(),
    status: InvoiceStatus,
    /** R9: tiền của hàng trả = trừ nợ + hoàn tiền mặt + hoàn chuyển khoản. */
    total: z.number().int(),
    debtAmount: z.number().int(),
    paidCash: z.number().int(),
    paidTransfer: z.number().int(),
    createdAt: z.number().int(),
  })
  .meta({ id: 'SaleReturn' })

export type SaleReturn = z.infer<typeof SaleReturn>

/** F5: những gì còn trả được của một hoá đơn, và các phiếu trả đã lập (kể cả đã huỷ). R12: không có giá vốn. */
export const ReturnableInvoice = z
  .object({
    subtotal: z.number().int(),
    total: z.number().int(),
    /** Tiền hàng (trước giảm giá cả đơn) đã trả ở các phiếu còn hiệu lực. */
    returnedSubtotal: z.number().int(),
    /** Tiền thực đã hoàn (kể cả phần trừ nợ) ở các phiếu còn hiệu lực. */
    returnedTotal: z.number().int(),
    /** Số tiền tối đa còn trừ được vào nợ của hoá đơn này; vượt quá thì hoàn tiền. */
    debtReducible: z.number().int(),
    lines: z.array(
      DocLineView.extend({
        unitPrice: z.number().int(),
        lineTotal: z.number().int(),
        returnedQuantity: z.number().int(),
        returnedAmount: z.number().int(),
      }),
    ),
    returns: z.array(SaleReturn),
  })
  .meta({ id: 'ReturnableInvoice' })

export type ReturnableInvoice = z.infer<typeof ReturnableInvoice>
