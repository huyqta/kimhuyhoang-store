import { z } from 'zod'
import { Customer } from './customers'
import { PageNumberQuery, pagedOf, pageOf } from './pagination'

/** Việc làm dư nợ thay đổi; `*_CANCEL` là bút toán đảo khi huỷ chứng từ (R5). */
export const DebtEntryKind = z.enum([
  'SALE',
  'SALE_CANCEL',
  'RETURN',
  'RETURN_CANCEL',
  'PAYMENT',
  'PAYMENT_CANCEL',
  'ADJUSTMENT',
])

export type DebtEntryKind = z.infer<typeof DebtEntryKind>

/** F8: một dòng sổ công nợ (R11). */
export const DebtLedgerEntry = z
  .object({
    id: z.string(),
    createdAt: z.number().int(),
    kind: DebtEntryKind,
    /** `null` với bút toán điều chỉnh. */
    docNo: z.string().nullable(),
    /** Lý do của phiếu điều chỉnh; `null` với các loại khác. */
    reason: z.string().nullable(),
    storeName: z.string(),
    createdByName: z.string(),
    /**
     * R14: token đã tạo chứng từ, chỉ ở dòng gốc (dòng huỷ do người huỷ tạo). Tên được trùng nên kèm
     * thời điểm tạo token. R12: chỉ Admin; `null` khi tạo trên web hoặc người xem khác.
     */
    apiToken: z.object({ name: z.string(), createdAt: z.number().int() }).nullable(),
    /** R9: VNĐ, dương là ghi nợ, âm là giảm nợ. */
    amount: z.number().int(),
    /** Dư nợ ngay sau dòng này. */
    balanceAfter: z.number().int(),
  })
  .meta({ id: 'DebtLedgerEntry' })

export type DebtLedgerEntry = z.infer<typeof DebtLedgerEntry>

/** Sổ luôn xếp mới nhất trước: dư nợ sau chỉ đọc hiểu được theo đúng thứ tự phát sinh. */
export const DebtLedgerQuery = PageNumberQuery.pick({ page: true, pageSize: true })

export type DebtLedgerQuery = z.infer<typeof DebtLedgerQuery>

export const DebtLedger = pagedOf(DebtLedgerEntry).meta({ id: 'DebtLedger' })

export type DebtLedger = z.infer<typeof DebtLedger>

/** F8: khách đang nợ, kèm phần hoá đơn chưa trả ở từng cửa hàng. */
export const Debtor = Customer.extend({
  /** Nợ không gắn hoá đơn (điều chỉnh) chỉ nằm trong `debtBalance`. */
  openByStore: z.array(
    z.object({
      storeId: z.string(),
      storeName: z.string(),
      /** R9: VNĐ còn chưa trả của các hoá đơn ở cửa hàng này. */
      remaining: z.number().int(),
      /** Ngày bán của hoá đơn cũ nhất còn nợ. */
      oldestSoldAt: z.number().int(),
    }),
  ),
}).meta({ id: 'Debtor' })

export type Debtor = z.infer<typeof Debtor>

export const DebtorList = pageOf(Debtor).meta({ id: 'DebtorList' })

export type DebtorList = z.infer<typeof DebtorList>
