import { index, integer, sqliteTable } from 'drizzle-orm/sqlite-core'

/** Update Telegram đã xử lý, để tin được gửi lại không bị trả lời lần nữa. Cron dọn dòng cũ. */
export const telegramUpdates = sqliteTable(
  'telegram_updates',
  {
    updateId: integer('update_id').primaryKey(),
    receivedAt: integer('received_at').notNull(),
  },
  (table) => [index('telegram_updates_by_time').on(table.receivedAt)],
)
