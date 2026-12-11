import { lte } from 'drizzle-orm'
import { telegramUpdates } from '../../db/schema/telegram'
import type { ServiceDeps } from '../deps'

// Telegram chỉ giữ update chưa giao được trong 24 giờ.
const KEEP_MS = 7 * 86_400_000

export async function cleanupTelegramUpdates({ db, now }: ServiceDeps): Promise<void> {
  await db.delete(telegramUpdates).where(lte(telegramUpdates.receivedAt, now() - KEEP_MS))
}
