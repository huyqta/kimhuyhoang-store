import { z } from 'zod'
import { Id } from './id'
import { Store } from './stores'

/** Số hoá đơn nợ cũ nhất được liệt kê để chọn, cũng là số được chọn tối đa trên một phiếu. */
export const DEBT_PAYMENT_MAX_INVOICES = 100
export const DEBT_PAYMENT_NOTE_MAX_LENGTH = 200
const MAX_AMOUNT = 1_000_000_000_000

export const DebtPaymentMethod = z.enum(['CASH', 'TRANSFER'])

export type DebtPaymentMethod = z.infer<typeof DebtPaymentMethod>

/** F8: phiếu thu nợ. Cửa hàng thu lấy từ phiên (R12). */
export const CreateDebtPaymentInput = z
  .object({
    /** R13: do trình duyệt sinh (UUID v7) ngay khi mở form. */
    id: z.uuidv7(),
    customerId: Id,
    /** R9: VNĐ, không được vượt dư nợ. */
    amount: z.number().int().min(1).max(MAX_AMOUNT),
    method: DebtPaymentMethod,
    note: z.string().normalize('NFC').trim().max(DEBT_PAYMENT_NOTE_MAX_LENGTH),
    /** Chỉ trừ vào các hoá đơn này; bỏ trống thì trừ hoá đơn nợ cũ nhất trước. */
    invoiceIds: z.array(Id).min(1).max(DEBT_PAYMENT_MAX_INVOICES).optional(),
  })
  .meta({ id: 'CreateDebtPaymentInput' })

export type CreateDebtPaymentInput = z.infer<typeof CreateDebtPaymentInput>

export const DebtPayment = z
  .object({
    id: z.string(),
    docNo: z.string(),
    status: z.enum(['DONE', 'CANCELLED']),
    customerId: z.string(),
    amount: z.number().int(),
    method: DebtPaymentMethod,
    note: z.string(),
    createdAt: z.number().int(),
    createdBy: z.string(),
    /** Tiền trừ vào từng hoá đơn, cũ nhất trước. Tổng có thể nhỏ hơn `amount` khi có nợ điều chỉnh. */
    allocations: z.array(
      z.object({ invoiceId: z.string(), invoiceNo: z.string(), amount: z.number().int() }),
    ),
  })
  .meta({ id: 'DebtPayment' })

export type DebtPayment = z.infer<typeof DebtPayment>

/** F8: mọi thứ cần để in một phiếu thu, đọc một lần. */
export const DebtPaymentReceipt = DebtPayment.extend({
  store: Store.pick({ name: true, address: true, phone: true }),
  collectorName: z.string(),
  customer: z.object({ code: z.string(), name: z.string(), phone: z.string().nullable() }),
  /** R11: dư nợ của khách ngay trước và sau phiếu này. */
  debt: z.object({ before: z.number().int(), after: z.number().int() }),
}).meta({ id: 'DebtPaymentReceipt' })

export type DebtPaymentReceipt = z.infer<typeof DebtPaymentReceipt>

/** F8: dư nợ hiện tại và các hoá đơn còn nợ của một khách, ở mọi cửa hàng (R11). */
export const CustomerOpenDebt = z
  .object({
    debtBalance: z.number().int(),
    invoices: z.array(
      z.object({
        id: z.string(),
        invoiceNo: z.string(),
        storeName: z.string(),
        soldAt: z.number().int(),
        debtAmount: z.number().int(),
        /** Phần chưa thu. */
        remaining: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'CustomerOpenDebt' })

export type CustomerOpenDebt = z.infer<typeof CustomerOpenDebt>
