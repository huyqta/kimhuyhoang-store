import { z } from 'zod'

// Telegram giới hạn 4096 ký tự, còn Zod đếm đơn vị UTF-16 (một emoji là hai). Chặn chặt hơn
// Telegram thì webhook trả 400 và update đó bị gửi lại mãi.
const TEXT_MAX_UNITS = 2 * 4096

/** Phần của một `Update` Telegram mà bot dùng; các trường khác bị bỏ qua. */
export const TelegramUpdate = z
  .object({
    update_id: z.number().int().nonnegative(),
    message: z
      .object({
        chat: z.object({ id: z.number().int() }),
        text: z.string().max(TEXT_MAX_UNITS).optional(),
      })
      .optional(),
  })
  .meta({ id: 'TelegramUpdate' })

export type TelegramUpdate = z.infer<typeof TelegramUpdate>
