import { z } from 'zod'
import { Amount } from './products'

/** Cài đặt chung toàn chuỗi. */
export const Settings = z
  .object({
    /** R9: VNĐ. Hạn mức nợ gán cho khách mới; đổi không ảnh hưởng khách đã có. */
    defaultDebtLimit: Amount,
  })
  .meta({ id: 'Settings' })

export type Settings = z.infer<typeof Settings>
