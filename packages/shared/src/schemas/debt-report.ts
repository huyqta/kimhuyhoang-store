import { z } from 'zod'
import { Id } from './id'
import { periodFields, withPeriodRules } from './report-period'

/** F7: nợ phải thu hiện tại. Chỉ Admin (R12). */
export const DebtReportQuery = z.object({
  /** Bỏ trống: mọi cửa hàng. */
  storeId: Id.optional(),
})

export type DebtReportQuery = z.infer<typeof DebtReportQuery>

/** R9: VNĐ còn chưa trả theo tuổi của từng hoá đơn; khoá là `DebtAge`. */
const DebtByAge = z
  .object({
    UP_TO_30: z.number().int(),
    FROM_31_TO_60: z.number().int(),
    OVER_60: z.number().int(),
  })
  .meta({ id: 'DebtByAge' })

export const DebtReport = z
  .object({
    /** Mọi cửa hàng: tổng dư nợ của khách (R11). Một cửa hàng: tổng còn nợ của hoá đơn ở đó. */
    total: z.number().int(),
    byAge: DebtByAge,
    /** Nợ điều chỉnh, không thuộc hoá đơn nên không có tuổi và cửa hàng; bằng 0 khi lọc cửa hàng. */
    uninvoiced: z.number().int(),
    /** Chỉ gồm cửa hàng còn hoá đơn chưa trả. */
    stores: z.array(
      z.object({
        storeId: z.string(),
        storeName: z.string(),
        total: z.number().int(),
        byAge: DebtByAge,
      }),
    ),
  })
  .meta({ id: 'DebtReport' })

export type DebtReport = z.infer<typeof DebtReport>

export const DebtMovementQuery = withPeriodRules(z.object(periodFields))

export type DebtMovementQuery = z.infer<typeof DebtMovementQuery>

/** R9: VNĐ, lấy từ sổ công nợ. Bút toán đảo khi huỷ trừ vào đúng cột của chứng từ bị huỷ (R5). */
const DebtMovementFigures = z
  .object({
    /** Nợ phát sinh từ hoá đơn bán. */
    newDebt: z.number().int(),
    /** Tiền thu bằng phiếu thu nợ. */
    collected: z.number().int(),
    /** Nợ được trừ bằng hàng trả. */
    returned: z.number().int(),
    /** Điều chỉnh: dương là tăng nợ, âm là giảm nợ. */
    adjusted: z.number().int(),
    /** Dư nợ thay đổi: `newDebt - collected - returned + adjusted`. */
    netChange: z.number().int(),
  })
  .meta({ id: 'DebtMovementFigures' })

export type DebtMovementFigures = z.infer<typeof DebtMovementFigures>

export const DebtMovementReport = z
  .object({
    /** Chỉ gồm cửa hàng có bút toán trong kỳ. */
    items: z.array(DebtMovementFigures.extend({ storeId: z.string(), storeName: z.string() })),
    totals: DebtMovementFigures,
  })
  .meta({ id: 'DebtMovementReport' })

export type DebtMovementReport = z.infer<typeof DebtMovementReport>
