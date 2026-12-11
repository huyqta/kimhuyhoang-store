import { z } from 'zod'
import { Amount } from './products'

/** Cài đặt chung toàn chuỗi. */
export const Settings = z
  .object({
    /** R9: VNĐ. Hạn mức nợ gán cho khách mới; đổi không ảnh hưởng khách đã có. */
    defaultDebtLimit: Amount,
    /** Giờ Việt Nam (0–23) bot Telegram gửi báo cáo cuối ngày. */
    dailyReportHour: z.number().int().min(0).max(23),
  })
  .meta({ id: 'Settings' })

export type Settings = z.infer<typeof Settings>

/** Mỗi phần của trang Cài đặt lưu riêng: trường không gửi giữ nguyên. */
export const UpdateSettingsInput = Settings.partial().meta({ id: 'UpdateSettingsInput' })

export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInput>
