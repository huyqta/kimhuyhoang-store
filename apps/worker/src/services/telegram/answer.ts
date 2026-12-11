import type { TelegramUpdate } from '@kimhuyhoang/shared'
import { telegramUpdates } from '../../db/schema/telegram'
import type { ServiceDeps } from '../deps'
import { parseCommand } from './command'
import { replyTo } from './replies'

export interface ChatChannel {
  allowedChatIds: ReadonlySet<number>
  send: (chatId: number, text: string) => Promise<void>
}

/** `false` khi update này đã được nhận trước đó. */
async function claimUpdate({ db, now }: ServiceDeps, updateId: number): Promise<boolean> {
  const claimed = await db
    .insert(telegramUpdates)
    .values({ updateId, receivedAt: now() })
    .onConflictDoNothing()
    .returning({ updateId: telegramUpdates.updateId })
  return claimed.length > 0
}

/** R14: chỉ trả lời lệnh đến từ chat của gia đình; mọi tin khác bị bỏ qua, không phản hồi. */
export async function answerTelegramUpdate(
  deps: ServiceDeps,
  channel: ChatChannel,
  { update_id: updateId, message }: TelegramUpdate,
): Promise<void> {
  if (!message?.text || !channel.allowedChatIds.has(message.chat.id)) return
  const command = parseCommand(message.text)
  if (!command || !(await claimUpdate(deps, updateId))) return
  await channel.send(message.chat.id, await replyTo(deps, command))
}
