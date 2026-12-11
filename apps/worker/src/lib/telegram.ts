// Giới hạn một tin nhắn của Telegram; dài hơn thì API từ chối cả tin.
const MESSAGE_MAX_LENGTH = 4096

/** Worker secret của bot (README); thiếu thì bot tắt. */
export interface TelegramEnv {
  TELEGRAM_BOT_TOKEN?: string
  /** `secret_token` đã đăng ký cùng webhook. */
  TELEGRAM_WEBHOOK_SECRET?: string
  /** ID các chat được hỏi bot, cách nhau bằng dấu phẩy. */
  TELEGRAM_CHAT_IDS?: string
  /** ID nhóm nhận báo cáo cuối ngày. */
  TELEGRAM_REPORT_CHAT_ID?: string
}

export interface TelegramBot {
  webhookSecret: string
  allowedChatIds: ReadonlySet<number>
  send: (chatId: number, text: string) => Promise<void>
}

const chatIdsOf = (list: string) =>
  list
    .split(',')
    .map((id) => Number(id.trim()))
    .filter((id) => Number.isSafeInteger(id) && id !== 0)

/** Gửi văn bản thuần (không `parse_mode`): tên hàng, tên khách không thành định dạng hay liên kết. */
async function sendMessage(botToken: string, chatId: number, text: string): Promise<void> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, MESSAGE_MAX_LENGTH) }),
  })
  // Không đưa URL vào lỗi: nó chứa token của bot.
  if (!response.ok) throw new Error(`Telegram sendMessage trả ${String(response.status)}`)
}

/** Bot trả lời lệnh; `null` khi môi trường chưa cấu hình đủ. */
export function telegramBot(env: TelegramEnv): TelegramBot | null {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: webhookSecret, TELEGRAM_CHAT_IDS } = env
  if (!token || !webhookSecret || !TELEGRAM_CHAT_IDS) return null
  return {
    webhookSecret,
    allowedChatIds: new Set(chatIdsOf(TELEGRAM_CHAT_IDS)),
    send: (chatId, text) => sendMessage(token, chatId, text),
  }
}

/** Gửi tin vào nhóm nhận báo cáo; `null` khi môi trường chưa cấu hình. */
export function telegramReportChannel(env: TelegramEnv): ((text: string) => Promise<void>) | null {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_REPORT_CHAT_ID } = env
  const [chatId] = chatIdsOf(TELEGRAM_REPORT_CHAT_ID ?? '')
  if (!token || chatId === undefined) return null
  return (text) => sendMessage(token, chatId, text)
}
