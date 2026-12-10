import { z } from 'zod'
import { DocLineView } from './doc-lines'
import { Id } from './id'
import { Amount } from './products'
import { Store } from './stores'

// Giới hạn cỡ một chứng từ: CPU và số dòng ghi D1 của một request.
const INVOICE_MAX_ITEMS = 100
/** Nhân viên nhập đơn sau khi bán, nên ngày bán được lùi trong khoảng này. */
export const INVOICE_MAX_BACKDATE_DAYS = 30
// Tổng tiền của cả đơn được lớn hơn trần của một đơn giá.
const MAX_PAYMENT = 1_000_000_000_000
const Payment = z.number().int().min(0).max(MAX_PAYMENT)

const InvoiceItemInput = z.object({
  productId: Id,
  /** R9: số lượng × 1000, luôn dương. */
  quantity: Amount.min(1),
  /** R9: giá thực bán, VNĐ; nhân viên được sửa so với giá niêm yết. */
  unitPrice: Amount,
  /** R9: giảm giá của cả dòng, VNĐ. */
  discount: Payment,
})

export const CreateInvoiceInput = z
  .object({
    /** R13: do trình duyệt sinh (UUID v7) ngay khi mở giỏ hàng. */
    id: z.uuidv7(),
    /** `null`: khách lẻ. */
    customerId: Id.nullable(),
    /** Ngày bán theo giờ Việt Nam; bỏ trống là hôm nay. */
    soldDate: z.iso.date().optional(),
    items: z
      .array(InvoiceItemInput)
      .min(1)
      .max(INVOICE_MAX_ITEMS)
      .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
        error: 'Mỗi hàng chỉ xuất hiện một dòng',
      }),
    /** R9: giảm giá cả đơn, VNĐ. */
    discount: Payment,
    /** Tiền thực thu, đã trừ tiền thừa. Phần còn thiếu so với tổng là nợ. */
    paidCash: Payment,
    paidTransfer: Payment,
    /** Chỉ Admin: cho khách nợ vượt hạn mức. */
    allowOverLimit: z.boolean().optional(),
  })
  .meta({ id: 'CreateInvoiceInput' })

export type CreateInvoiceInput = z.infer<typeof CreateInvoiceInput>

// R12: không có giá vốn.
export const Invoice = z
  .object({
    id: z.string(),
    invoiceNo: z.string(),
    status: z.enum(['DONE', 'CANCELLED']),
    warehouseId: z.string(),
    customerId: z.string().nullable(),
    subtotal: z.number().int(),
    discount: z.number().int(),
    total: z.number().int(),
    paidCash: z.number().int(),
    paidTransfer: z.number().int(),
    debtAmount: z.number().int(),
    /** Thời điểm bán (người nhập chọn ngày). */
    soldAt: z.number().int(),
    /** Thời điểm nhập vào hệ thống. */
    createdAt: z.number().int(),
    createdBy: z.string(),
    items: z.array(
      DocLineView.extend({
        unitPrice: z.number().int(),
        discount: z.number().int(),
        lineTotal: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'Invoice' })

export type Invoice = z.infer<typeof Invoice>

/** F5: mọi thứ cần để in một hoá đơn, đọc một lần. */
export const InvoiceReceipt = Invoice.extend({
  store: Store.pick({ name: true, address: true, phone: true, receiptFooter: true }),
  sellerName: z.string(),
  /** `null`: khách lẻ. */
  customer: z.object({ name: z.string(), phone: z.string().nullable() }).nullable(),
  /** R11: dư nợ của khách ngay trước và sau hoá đơn này; `null` với khách lẻ. */
  debt: z.object({ before: z.number().int(), after: z.number().int() }).nullable(),
}).meta({ id: 'InvoiceReceipt' })

export type InvoiceReceipt = z.infer<typeof InvoiceReceipt>
